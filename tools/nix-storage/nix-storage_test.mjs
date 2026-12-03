import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { inspectDirenv, main, summarizeStore } from './nix-storage.mjs';

const execute = promisify(execFile);
const fakePath = (key, name) => `/nix/store/${key.repeat(32)}-${name}`;
const volume = 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk1 100000 60000 40000 60% /nix\n';
const fixture = async t => {
  const dir = await mkdtemp(join(tmpdir(), 'nix-storage-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const repo = join(dir, 'repo with spaces');
  const cache = join(repo, '.direnv');
  await mkdir(cache, { recursive: true });
  await execute('git', ['-C', repo, 'init', '-q']);
  await execute('git', ['-C', repo, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@invalid', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', 'base']);
  await symlink(fakePath('a', 'nix-shell-env'), join(cache, `flake-profile-${'a'.repeat(40)}`));
  return { dir, repo, cache };
};

test('reports a shared dependency once and keeps a separate rollback generation', () => {
  const current = fakePath('a', 'system-current');
  const old = fakePath('b', 'system-old');
  const shared = fakePath('c', 'shared');
  const dead = fakePath('d', 'unreachable');
  const raw = JSON.stringify({
    [current]: { narSize: 8, references: [shared] }, [old]: { narSize: 4, references: [shared] },
    [shared]: { narSize: 50 }, [dead]: { narSize: 12 },
  });
  const roots = `/run/current-system -> ${current}\n/nix/profiles/system-2-link -> ${current}\n/nix/profiles/system-1-link -> ${old}\n`;
  const report = summarizeStore(raw, roots, `${dead}\n`, 10);
  assert.deepEqual(report.largestRoots, [
    { root: '/nix/profiles/system-2-link', closureNarBytes: 58, exclusiveNarBytes: 8 },
    { root: '/nix/profiles/system-1-link', closureNarBytes: 54, exclusiveNarBytes: 4 },
  ]);
  assert.deepEqual(report.collectible, { count: 1, narBytes: 12 });
  assert.equal(report.largestPaths[0].roots.length, 2);
});

test('clean previews unreachable paths without invoking GC', async () => {
  const calls = [];
  const output = [];
  const run = async (program, args) => {
    calls.push([program, ...args]);
    return { stdout: program === 'df' ? volume : `${fakePath('a', 'dead-path')}\n`, stderr: '' };
  };
  await main(['clean', '--optimise'], { run, print: line => output.push(line) });
  assert.deepEqual(calls, [
    ['df', '-k', '-P', '/nix/store'], ['nix-store', '--store', 'auto', '--gc', '--print-dead'],
  ]);
  assert.match(output.join('\n'), /1 currently unreachable/);
});

test('refuses open, unrecognised, and tracked direnv data', async t => {
  const { repo, cache } = await fixture(t);
  await assert.rejects(inspectDirenv(repo, [join(repo, 'open.txt')]), /open files/);
  const plan = await inspectDirenv(repo, []);
  assert.equal(plan.profiles.length, 1);
  await writeFile(join(cache, 'work-notes.md'), 'keep me');
  await assert.rejects(inspectDirenv(repo, []), /Unrecognised nix-direnv entry/);
  await execute('git', ['-C', repo, 'add', '--', '.direnv/work-notes.md']);
  await assert.rejects(inspectDirenv(repo, []), /untracked .direnv/);
  assert.equal(await readFile(join(cache, 'work-notes.md'), 'utf8'), 'keep me');
});

test('apply archives an explicit cache and records both GC and optimise', async t => {
  const { dir, repo, cache } = await fixture(t);
  const state = join(dir, 'state');
  const previous = process.env.XDG_STATE_HOME;
  process.env.XDG_STATE_HOME = state;
  t.after(() => {
    if (previous === undefined) delete process.env.XDG_STATE_HOME;
    else process.env.XDG_STATE_HOME = previous;
  });
  const commands = [];
  const run = async (program, args) => {
    if (program === 'git') return execute(program, args);
    if (program === 'df') return { stdout: volume, stderr: '' };
    if (program === 'lsof' || program === 'nix-store') return { stdout: '', stderr: '' };
    commands.push(args);
    return { stdout: '0 store paths deleted\n', stderr: '' };
  };
  await main(['clean', '--apply', '--retire-direnv', repo, '--optimise'], { run, print: () => {} });
  await assert.rejects(readdir(cache), { code: 'ENOENT' });
  const base = join(state, 'nix-storage');
  const [name] = await readdir(base);
  const record = JSON.parse(await readFile(join(base, name, 'report.json'), 'utf8'));
  assert.equal(record.caches[0].archived, true);
  assert.equal((await readdir(record.caches[0].saved)).length, 1);
  assert.equal(record.after.mount, '/nix');
  assert.deepEqual(commands, [['--store', 'auto', 'store', 'gc'], ['--store', 'auto', 'store', 'optimise']]);
});
