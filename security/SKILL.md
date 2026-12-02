---
name: security
description: Review Node.js and pnpm dependencies for advisories, reachability, and update plans, or perform a defensive frontend security review covering XSS, CSRF, authorization, input validation, and exposure of secrets.
---

# Security review

| Task | Guide |
| --- | --- |
| Audit and update Node.js dependencies or triage findings from pnpm audit | [Dependency review](references/dependency-review.md) |
| Review frontend security in source or triage findings from the weekly collector | [Frontend security](references/frontend-weekly.md) and [collector contract](references/collection-contract.md) |

Prioritize advisories by exposure and reachability in the project. The dependency guide's bundled `scripts/audit-report.mjs` provides structured audit output. Base findings on the code, configuration, and available reports.
