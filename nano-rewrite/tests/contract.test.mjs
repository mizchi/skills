import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/contract.mjs', import.meta.url));

function run(root, expected, ...args) {
  const log = join(root, 'command.log');
  const fd = openSync(log, 'w');
  try {
    const result = spawnSync(process.execPath, [script, ...args], { stdio: ['ignore', fd, fd] });
    assert.ifError(result.error);
    const output = readFileSync(log, 'utf8');
    assert.equal(result.status, expected, output);
    return output;
  } finally {
    closeSync(fd);
  }
}

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'nano-rewrite-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('seals reproducibly and reports changed, added and missing contract entries', (t) => {
  const root = workspace(t);
  const contract = join(root, 'contract');
  const manifest = join(root, 'manifest.json');
  const second = join(root, 'second.json');
  mkdirSync(join(contract, 'fixtures', 'empty'), { recursive: true });
  writeFileSync(join(contract, 'scope.md'), 'rewrite read\n');
  writeFileSync(join(contract, 'fixtures', 'expected.txt'), 'A\n');
  writeFileSync(join(contract, 'baseline.log'), 'pass\npass\n');

  run(root, 0, 'seal', contract, manifest);
  run(root, 0, 'verify', contract, manifest);
  run(root, 0, 'seal', contract, second);
  assert.deepEqual(readFileSync(manifest), readFileSync(second));
  run(root, 2, 'seal', contract, manifest);
  run(root, 0, 'verify', contract, manifest);

  writeFileSync(join(contract, 'fixtures', 'expected.txt'), 'B\n');
  rmSync(join(contract, 'fixtures', 'empty'), { recursive: true });
  writeFileSync(join(contract, 'extra'), '');
  const output = run(root, 1, 'verify', contract, manifest);
  assert.match(output, /Changed: "fixtures\/expected\.txt"/);
  assert.match(output, /Missing: "fixtures\/empty"/);
  assert.match(output, /Added: "extra"/);
});

test('checks file permissions and rejects unsafe or invalid contract inputs', { skip: process.platform === 'win32' }, (t) => {
  const root = workspace(t);
  const contract = join(root, 'contract');
  const manifest = join(root, 'manifest.json');
  const runner = join(contract, 'runner');
  mkdirSync(contract);
  run(root, 2, 'seal', contract, manifest);
  writeFileSync(runner, 'run checks\n', { mode: 0o644 });
  run(root, 2, 'seal', contract, join(contract, 'manifest.json'));
  run(root, 0, 'seal', contract, manifest);
  chmodSync(runner, 0o755);
  assert.match(run(root, 1, 'verify', contract, manifest), /Changed: "runner"/);
  symlinkSync(manifest, join(contract, 'link'));
  assert.match(run(root, 2, 'verify', contract, manifest), /regular file or directory/);
  rmSync(join(contract, 'link'));
  writeFileSync(manifest, '{"version":1,"entries":[]}');
  run(root, 2, 'verify', contract, manifest);
});

test('measures staged trees and only counts tokens with the supplied command', (t) => {
  const root = workspace(t);
  const before = join(root, 'before');
  const after = join(root, 'after');
  mkdirSync(join(before, 'src'), { recursive: true });
  mkdirSync(after);
  writeFileSync(join(before, 'src', 'read.txt'), 'é xy\r\nz');
  writeFileSync(join(before, 'empty.txt'), '');
  writeFileSync(join(after, 'read.txt'), 'z\n');
  const expected = {
    before: { bytes: 8, lines: 2, files: 2 },
    after: { bytes: 2, lines: 1, files: 1 },
  };
  assert.deepEqual(JSON.parse(run(root, 0, 'measure', before, after)), expected);

  const tokenizer = 'const {readFileSync} = require("node:fs"); ' +
    'console.log((readFileSync(0, "utf8").match(/\\S+/g) ?? []).length);';
  const result = run(root, 0, 'measure', before, after, '--tokenizer', process.execPath, '-e', tokenizer);
  assert.deepEqual(JSON.parse(result), {
    before: { ...expected.before, tokens: 3 },
    after: { ...expected.after, tokens: 1 },
  });
  const invalid = run(root, 2, 'measure', before, after, '--tokenizer', process.execPath, '-e', 'console.log("3 tokens")');
  assert.equal(invalid, 'Expected a token count for "empty.txt"\n');
});
