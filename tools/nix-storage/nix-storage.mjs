#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readdir, readlink, realpath, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { promisify } from 'node:util';

const store = '/nix/store';
const storePath = /^\/nix\/store\/[0-9a-z]{32}-[^/\s]+$/;
const execute = promisify(execFile);

const help = `Usage: nix-storage audit [--json] [--limit N]
       nix-storage clean [--apply] [--optimise] [--retire-direnv REPO]...

Audit measures the local store volume and lists the largest store paths and root groups.
Clean previews a normal Nix GC. --apply removes unreachable paths; --optimise also
hard-links duplicate files. --retire-direnv adds an explicit project's inactive,
untracked nix-direnv cache to the cleanup. Cache directories and run logs are kept
under the private nix-storage state directory. Profile generations are never expired.`;

async function command(program, args, { mutation = false } = {}) {
  return execute(program, args, {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C' },
    timeout: mutation ? 0 : 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

const nix = (run, args, options) => run('nix', ['--store', 'auto', ...args], options);
const nixStore = (run, args) => run('nix-store', ['--store', 'auto', ...args]);

async function measureVolume(run) {
  const { stdout } = await run('df', ['-k', '-P', store]);
  const row = /^(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+(.+)$/.exec(stdout.trim().split('\n').at(-1));
  if (!row) throw new Error('Could not read the Nix store volume from df');
  const [, device, capacity, used, available, mount] = row;
  return { device, mount, capacityBytes: Number(capacity) * 1024, usedBytes: Number(used) * 1024, availableBytes: Number(available) * 1024 };
}

function readPathInfo(stdout) {
  const data = JSON.parse(stdout);
  const records = Array.isArray(data) ? data.map(info => [info.path, info]) : Object.entries(data);
  return new Map(records.filter(([path, info]) => storePath.test(path) && Number.isSafeInteger(info?.narSize)));
}

function groupRoots(stdout) {
  const rootsByTarget = new Map();
  for (const line of stdout.split('\n')) {
    const match = /^(.*) -> (\/nix\/store\/[^/\s]+)$/.exec(line);
    if (!match || !storePath.test(match[2])) continue;
    const [, source, target] = match;
    if (!rootsByTarget.has(target)) rootsByTarget.set(target, []);
    rootsByTarget.get(target).push(source);
  }
  const groups = new Map();
  for (const [target, sources] of rootsByTarget) {
    const systemGeneration = sources.find(source => /\/system-\d+-link$/.test(source));
    for (const source of sources) {
      const direnv = /^(.+\/\.direnv)\//.exec(source);
      const label = source === '/run/current-system' && systemGeneration
        ? systemGeneration
        : direnv?.[1] ?? source;
      if (!groups.has(label)) groups.set(label, new Set());
      groups.get(label).add(target);
    }
  }
  return groups;
}

export function summarizeStore(rawInfo, rawRoots, rawDead, limit) {
  const paths = readPathInfo(rawInfo);
  const roots = groupRoots(rawRoots);
  const owners = new Map();
  const closures = new Map();
  const narBytes = entries => [...entries].reduce((sum, path) => sum + (paths.get(path)?.narSize ?? 0), 0);
  for (const [root, pointers] of roots) {
    const pending = [...pointers];
    const seen = new Set();
    while (pending.length) {
      const path = pending.pop();
      if (seen.has(path) || !paths.has(path)) continue;
      seen.add(path);
      if (!owners.has(path)) owners.set(path, new Set());
      owners.get(path).add(root);
      for (const ref of paths.get(path).references ?? []) {
        pending.push(ref.startsWith('/') ? ref : `${store}/${ref}`);
      }
    }
    closures.set(root, seen);
  }
  const dead = new Set(rawDead.split('\n').filter(path => storePath.test(path)));
  const largestPaths = [...paths]
    .sort(([, a], [, b]) => b.narSize - a.narSize)
    .slice(0, limit)
    .map(([path, info]) => ({ path, narBytes: info.narSize, collectible: dead.has(path), roots: [...(owners.get(path) ?? [])].sort() }));
  const largestRoots = [...closures].map(([root, members]) => ({
    root,
    closureNarBytes: narBytes(members),
    exclusiveNarBytes: narBytes([...members].filter(path => owners.get(path).size === 1 && !dead.has(path))),
  })).sort((a, b) => b.exclusiveNarBytes - a.exclusiveNarBytes || b.closureNarBytes - a.closureNarBytes).slice(0, limit);
  return { pathCount: paths.size, narBytes: narBytes(paths.keys()), collectible: { count: dead.size, narBytes: narBytes(dead) }, largestPaths, largestRoots };
}

async function audit(limit, run) {
  const [volume, { stdout: info }] = await Promise.all([
    measureVolume(run), nix(run, ['path-info', '--all', '--json']),
  ]);
  const roots = await nixStore(run, ['--gc', '--print-roots']);
  const dead = await nixStore(run, ['--gc', '--print-dead']);
  return { volume, ...summarizeStore(info, roots.stdout, dead.stdout, limit) };
}

async function openPaths(run) {
  const { stdout } = await run('lsof', ['-nP', '-F0n']);
  return stdout.split('\0').map(field => field.trimStart()).filter(field => field.startsWith('n/')).map(field => field.slice(1));
}

export async function inspectDirenv(input, pathsInUse, run = command) {
  const requested = resolve(input);
  const repo = await realpath(requested);
  const cache = join(repo, '.direnv');
  const usage = pathsInUse.some(path => [requested, repo].some(parent => path === parent || path.startsWith(`${parent}${sep}`)));
  if (usage) throw new Error(`Project has open files: ${repo}`);
  const [top, tracked, committed] = await Promise.all([
    run('git', ['-C', repo, 'rev-parse', '--show-toplevel']),
    run('git', ['-C', repo, 'ls-files', '-z', '--', '.direnv']),
    run('git', ['-C', repo, 'ls-tree', '-r', '-z', 'HEAD', '--', '.direnv']),
  ]);
  if (await realpath(top.stdout.trim()) !== repo || tracked.stdout || committed.stdout) {
    throw new Error(`Use a repository root with an untracked .direnv cache: ${repo}`);
  }
  const metadata = await lstat(cache);
  if (!metadata.isDirectory() || await realpath(cache) !== cache) throw new Error(`Expected a real directory: ${cache}`);
  const profiles = [];
  for (const entry of await readdir(cache, { withFileTypes: true })) {
    const path = join(cache, entry.name);
    if (entry.isDirectory() && (entry.name === 'bin' || entry.name === 'flake-inputs')) {
      for (const child of await readdir(path, { withFileTypes: true })) {
        if (entry.name === 'bin' && child.name === 'nix-direnv-reload' && child.isFile()) continue;
        const inputPath = join(path, child.name);
        if (entry.name === 'flake-inputs' && child.isSymbolicLink() && /^[a-z0-9]{32}-source$/.test(child.name)) {
          const target = await readlink(inputPath);
          if (storePath.test(target) && basename(target) === child.name) continue;
        }
        throw new Error(`Unrecognised nix-direnv entry: ${inputPath}`);
      }
    } else if (/^flake-profile-[a-f0-9]{40}$/.test(entry.name) && entry.isSymbolicLink()) {
      const target = await readlink(path);
      if (!storePath.test(target) || !target.endsWith('-nix-shell-env')) throw new Error(`Unexpected flake profile: ${path}`);
      profiles.push(target);
    } else if (!/^flake-profile-[a-f0-9]{40}\.rc$/.test(entry.name) || !entry.isFile()) {
      throw new Error(`Unrecognised nix-direnv entry: ${path}`);
    }
  }
  if (!profiles.length) throw new Error(`No nix-direnv flake profile found: ${cache}`);
  return { repo, cache, profiles, identity: [metadata.dev, metadata.ino, metadata.mtimeMs] };
}

function statePath() {
  const xdg = process.env.XDG_STATE_HOME;
  return join(xdg && isAbsolute(xdg) ? xdg : join(homedir(), '.local', 'state'), 'nix-storage');
}

async function clean({ apply, optimise, 'retire-direnv': projects = [] }, run, print) {
  const before = await measureVolume(run);
  const opens = projects.length ? await openPaths(run) : [];
  const candidates = new Map();
  for (const repo of projects) {
    const item = await inspectDirenv(repo, opens, run);
    candidates.set(item.cache, item);
  }
  const dead = await nixStore(run, ['--gc', '--print-dead']);
  const previewCount = new Set(dead.stdout.split('\n').filter(path => storePath.test(path))).size;
  print(`${apply ? 'Cleanup' : 'Preview'}: ${previewCount} currently unreachable store paths on ${before.mount}`);
  for (const item of candidates.values()) print(`nix-direnv cache: ${item.cache}`);
  if (optimise) print('Store optimisation requested.');
  if (!apply) {
    print('Use clean --apply to perform the reviewed cleanup.');
    return;
  }
  const state = statePath();
  await mkdir(state, { recursive: true, mode: 0o700 });
  const stateMeta = await lstat(state);
  if (!stateMeta.isDirectory() || stateMeta.uid !== process.getuid() || (stateMeta.mode & 0o077)) {
    throw new Error(`Expected a private state directory: ${state}`);
  }
  const journal = await mkdtemp(join(state, 'run-'));
  const report = { before, previewCount, caches: [] };
  const save = async () => {
    const path = join(journal, 'report.json');
    const temp = `${path}.tmp`;
    await writeFile(temp, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
    await rename(temp, path);
  };
  await save();
  print(`Run record: ${journal}`);
  try {
    for (const item of candidates.values()) {
      const fresh = await inspectDirenv(item.repo, await openPaths(run), run);
      if (JSON.stringify(fresh.identity) !== JSON.stringify(item.identity)) throw new Error(`Cache changed: ${item.cache}`);
      if ((await stat(journal)).dev !== fresh.identity[0]) throw new Error(`Archive is on a different volume: ${item.cache}`);
      const saved = join(journal, `direnv-${report.caches.length + 1}`);
      const cache = { source: item.cache, saved, profiles: fresh.profiles, archived: false };
      report.caches.push(cache);
      await save();
      await rename(item.cache, saved);
      cache.archived = true;
      await save();
    }
    const gc = await nix(run, ['store', 'gc'], { mutation: true });
    await writeFile(join(journal, 'gc.log'), `${gc.stdout}${gc.stderr}`, { mode: 0o600 });
    report.afterGc = await measureVolume(run);
    await save();
    print(summary(gc, /store paths? deleted/, 'Nix GC completed.'));
    if (optimise) {
      const outcome = await nix(run, ['store', 'optimise'], { mutation: true });
      await writeFile(join(journal, 'optimise.log'), `${outcome.stdout}${outcome.stderr}`, { mode: 0o600 });
      print(summary(outcome, /freed by hard-linking/, 'Nix store optimisation completed.'));
    }
    report.after = await measureVolume(run);
    await save();
    print(`Used on ${before.mount}: ${formatSize(before.usedBytes)} → ${formatSize(report.after.usedBytes)}`);
  } catch (error) {
    report.error = error.message.split('\n')[0];
    await save();
    if (error.stdout || error.stderr) await writeFile(join(journal, 'error.log'), `${error.stdout ?? ''}${error.stderr ?? ''}`, { mode: 0o600 });
    throw error;
  }
}

function summary(result, pattern, fallback) {
  return `${result.stdout}\n${result.stderr}`.split('\n').findLast(line => pattern.test(line)) ?? fallback;
}

const formatSize = bytes => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(2)} GiB` : `${(bytes / 1024 ** 2).toFixed(1)} MiB`;

export async function main(args, { run = command, print = console.log } = {}) {
  if (!args.length || args.includes('--help')) {
    print(help);
    return;
  }
  const [mode, ...rest] = args;
  if (mode === 'clean') {
    const { values } = parseArgs({ args: rest, options: {
      apply: { type: 'boolean' }, optimise: { type: 'boolean' }, 'retire-direnv': { type: 'string', multiple: true },
    } });
    return clean(values, run, print);
  }
  if (mode !== 'audit') throw new Error(`Unknown command: ${mode}`);
  const { values } = parseArgs({ args: rest, options: { json: { type: 'boolean' }, limit: { type: 'string', default: '10' } } });
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit needs a positive integer');
  const report = await audit(limit, run);
  if (values.json) {
    print(JSON.stringify(report, null, 2));
    return;
  }
  print(`Nix volume ${report.volume.mount}: ${formatSize(report.volume.usedBytes)} used, ${formatSize(report.volume.availableBytes)} available`);
  print(`Store: ${report.pathCount} paths, ${formatSize(report.narBytes)} NAR size; ${report.collectible.count} currently unreachable (${formatSize(report.collectible.narBytes)} NAR)`);
  print('\nLargest store paths by NAR size');
  for (const item of report.largestPaths) {
    print(`  ${formatSize(item.narBytes)}  ${item.path}${item.collectible ? ' (unreachable)' : ''}`);
    if (item.roots.length) print(`    ${item.roots.join(', ')}`);
  }
  print('\nRoot groups by exclusive NAR size (shared files can reduce space recovered)');
  for (const item of report.largestRoots) print(`  ${formatSize(item.exclusiveNarBytes)} exclusive / ${formatSize(item.closureNarBytes)} total  ${item.root}`);
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message.split('\n')[0]);
    process.exitCode = 1;
  }
}
