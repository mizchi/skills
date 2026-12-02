import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const check = process.argv.includes('--check');
const resources = {
  'frontend/references/weekly-performance.md': 'performance/references/frontend-weekly.md',
  'frontend/references/weekly-security.md': 'security/references/frontend-weekly.md',
  'oss-maintainer-persona/references/en.md': 'natural-writing/references/en.md',
  'oss-maintainer-persona/references/ja.md': 'natural-writing/references/ja.md',
  'oss-maintainer-persona/scripts/slopscore.py': 'natural-writing/scripts/slopscore.py',
};

for (const [destination, source] of Object.entries(resources)) {
  const target = join(root, destination);
  const content = readFileSync(join(root, source), 'utf8');
  if (check) {
    if (readFileSync(target, 'utf8') !== content) throw new Error(`Out-of-date skill resource: ${destination}`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
