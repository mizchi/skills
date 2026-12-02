import { readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const collectors = {
  'audit-triage.sh': 'triage',
  'audit-ci.sh': 'ci',
  'audit-deps.sh': 'deps',
  'audit-trend-watch.sh': 'trend-watch',
  'audit-typescript.sh': 'typescript',
  'audit-lint.sh': 'lint',
  'audit-similarity.sh': 'similarity',
  'audit-security.sh': 'security',
  'audit-coverage.sh': 'coverage',
};
const check = process.argv.includes('--check');
const core = readFileSync(join(root, 'scripts/frontend-audit.mjs'), 'utf8')
  .replace("'../security/scripts/audit-report.mjs'", "'./audit-report.mjs'");
const parser = readFileSync(join(root, 'security/scripts/audit-report.mjs'), 'utf8');
const contract = readFileSync(join(root, 'frontend/references/collection-contract.md'), 'utf8');

const files = {
  'frontend/scripts/frontend-audit.mjs': core,
  'frontend/scripts/audit-report.mjs': parser,
};
for (const [name, mode] of Object.entries(collectors)) {
  files[`frontend/scripts/${name}`] = `#!/bin/sh\nset -eu\nexec node "$(dirname "$0")/frontend-audit.mjs" ${mode} "$@"\n`;
}
for (const skill of ['performance', 'security']) {
  files[`${skill}/references/collection-contract.md`] = contract;
  files[`frontend/references/weekly-${skill}.md`] = readFileSync(
    join(root, skill, 'references/frontend-weekly.md'),
    'utf8',
  );
}
for (const [path, content] of Object.entries(files)) {
  const dest = join(root, path);
  if (check) {
    if (readFileSync(dest, 'utf8') !== content) throw new Error(`Out-of-date collector resource: ${path}`);
  } else {
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
    if (path.endsWith('.sh')) chmodSync(dest, 0o755);
  }
}
console.log(`${check ? 'Verified' : 'Generated'} ${Object.keys(files).length} frontend collector resources`);
