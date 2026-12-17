import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync, lstatSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const usage = `Usage:
  node contract.mjs seal CONTRACT_DIR MANIFEST.json
  node contract.mjs verify CONTRACT_DIR MANIFEST.json
  node contract.mjs measure BEFORE_DIR AFTER_DIR [--tokenizer COMMAND [ARG...]]

Exit 0 on success, 1 on a contract mismatch, or 2 on invalid input or execution error.`;

function directory(path) {
  if (!lstatSync(path).isDirectory()) throw new Error(`Expected a directory: ${path}`);
  return realpathSync(path);
}

function* walk(root, prefix = '') {
  for (const name of readdirSync(join(root, prefix)).sort()) {
    const path = prefix ? `${prefix}/${name}` : name;
    const filename = join(root, path);
    const stat = lstatSync(filename);
    if (stat.isDirectory()) {
      yield { path, type: 'directory' };
      yield* walk(root, path);
    } else if (stat.isFile()) {
      yield { path, type: 'file', mode: stat.mode & 0o777, filename };
    } else {
      throw new Error(`Expected a regular file or directory: ${filename}`);
    }
  }
}

function snapshot(root) {
  return Array.from(walk(root), ({ filename, ...entry }) => {
    if (entry.type === 'file') {
      entry.sha256 = createHash('sha256').update(readFileSync(filename)).digest('hex');
    }
    return entry;
  });
}

function manifestPath(root, path) {
  const filename = join(realpathSync(dirname(path)), basename(path));
  const inside = relative(root, filename);
  if (!inside || (!isAbsolute(inside) && inside !== '..' && !inside.startsWith(`..${sep}`))) {
    throw new Error('Place the manifest outside the contract directory');
  }
  return filename;
}

function seal(root, filename) {
  const entries = snapshot(root);
  if (!entries.some(entry => entry.type === 'file')) {
    throw new Error('The contract directory must contain a file');
  }
  writeFileSync(filename, JSON.stringify({ version: 1, entries }, null, 2) + '\n', { flag: 'wx' });
}

function readManifest(filename) {
  if (!lstatSync(filename).isFile()) throw new Error(`Expected a regular manifest file: ${filename}`);
  const manifest = JSON.parse(readFileSync(filename, 'utf8'));
  if (manifest?.version !== 1 || !Array.isArray(manifest.entries)) {
    throw new Error('Invalid contract manifest format');
  }

  const entries = new Map();
  for (const entry of manifest.entries) {
    if (typeof entry?.path !== 'string' || !entry.path || entries.has(entry.path)) {
      throw new Error('Invalid or duplicate path in contract manifest');
    }
    if (entry.type === 'file') {
      if (!Number.isInteger(entry.mode) || entry.mode < 0 || entry.mode > 0o777 ||
          typeof entry.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.sha256)) {
        throw new Error(`Invalid file entry: ${JSON.stringify(entry.path)}`);
      }
    } else if (entry.type !== 'directory') {
      throw new Error(`Invalid entry type: ${JSON.stringify(entry.path)}`);
    }
    entries.set(entry.path, entry);
  }
  if (!manifest.entries.some(entry => entry.type === 'file')) {
    throw new Error('The contract manifest must contain a file');
  }
  return entries;
}

function verify(root, filename) {
  const expected = readManifest(filename);
  const actual = new Map(snapshot(root).map(entry => [entry.path, entry]));
  const paths = new Set([...expected.keys(), ...actual.keys()]);
  let status = 0;
  for (const path of paths) {
    if (isDeepStrictEqual(expected.get(path), actual.get(path))) continue;
    let change = 'Changed';
    if (!actual.has(path)) change = 'Missing';
    else if (!expected.has(path)) change = 'Added';
    console.error(`${change}: ${JSON.stringify(path)}`);
    status = 1;
  }
  return status;
}

function countTokens(bytes, [command, ...args], path) {
  const temporary = mkdtempSync(join(tmpdir(), 'nano-rewrite-tokenizer-'));
  const inputPath = join(temporary, 'input');
  const outputPath = join(temporary, 'output');
  let stdin;
  let stdout;
  let output;
  try {
    writeFileSync(inputPath, bytes);
    stdin = openSync(inputPath, 'r');
    stdout = openSync(outputPath, 'wx');
    execFileSync(command, args, { stdio: [stdin, stdout, 'inherit'] });
    output = readFileSync(outputPath, 'utf8').trim();
  } finally {
    if (stdout !== undefined) closeSync(stdout);
    if (stdin !== undefined) closeSync(stdin);
    rmSync(temporary, { recursive: true, force: true });
  }
  const count = Number(output);
  if (!/^\d+$/.test(output) || !Number.isSafeInteger(count)) {
    throw new Error(`Expected a token count for ${JSON.stringify(path)}`);
  }
  return count;
}

function measure(root, tokenizer) {
  const totals = { bytes: 0, lines: 0, files: 0 };
  if (tokenizer) totals.tokens = 0;
  for (const entry of walk(root)) {
    if (entry.type !== 'file') continue;
    const bytes = readFileSync(entry.filename);
    totals.files += 1;
    totals.bytes += bytes.length;
    for (const byte of bytes) {
      if (byte === 10) totals.lines += 1;
    }
    if (bytes.length && bytes.at(-1) !== 10) totals.lines += 1;
    if (tokenizer) {
      totals.tokens += countTokens(bytes, tokenizer, entry.path);
      if (!Number.isSafeInteger(totals.tokens)) throw new Error('Token total exceeds the safe integer range');
    }
  }
  return totals;
}

function main([command, ...args]) {
  if (command === '--help' && args.length === 0) {
    console.log(usage);
    return 0;
  }
  const [first, second, flag, ...tokenizer] = args;
  if ((command === 'seal' || command === 'verify') && args.length === 2 && first && second) {
    const root = directory(first);
    const filename = manifestPath(root, second);
    if (command === 'verify') return verify(root, filename);
    seal(root, filename);
    return 0;
  }
  if (command === 'measure' && first && second &&
      (args.length === 2 || (flag === '--tokenizer' && tokenizer[0]))) {
    const before = measure(directory(first), tokenizer.length ? tokenizer : undefined);
    const after = measure(directory(second), tokenizer.length ? tokenizer : undefined);
    console.log(JSON.stringify({ before, after }, null, 2));
    return 0;
  }
  throw new Error(usage);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
