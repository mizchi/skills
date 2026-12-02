# Frontend security review

Review the source for the requested security controls. In a weekly review, use the collector reports to locate candidates and compare prior findings.

- **XSS / CSRF** — sinks, sanitization, token handling
- **Authorization** — front vs back enforcement, token storage
- **Input validation** — client-side hints vs server-side enforcement
- **Secrets** — env var hygiene, build-time vs runtime secrets
- **Dependency CVEs** — reachable vs unreachable vulnerabilities

## Procedure

Collector reports use a versioned envelope: read values under `data`, inspect `status` and `issues`, and keep missing measurements distinct from zero. See the local collection contract.

1. Read `<client-repo>/.frontend-review/report/latest/raw/security.json` and `deps.json` if present. For a source-only review, start at routes, templates, API handlers, and bundler configuration relevant to the request.
2. For each high or critical dependency advisory, trace imports and call sites to the affected functionality. Record when reachability is unknown.
3. Trace untrusted values into HTML sinks such as `dangerouslySetInnerHTML`. Identify the encoding or sanitization and check that it matches the sink.
4. For state-changing endpoints with cookie authentication, verify the CSRF control. At protected endpoints, check that the server validates inputs and enforces authorization against the requested resource.
5. Review `process.env` and `import.meta.env` reads together with the bundler's public-variable rules. Check whether any secret enters client output without reproducing its value in the report.
6. For weekly reviews, compare the prior reports. A finding open for three or more weeks is a candidate for a static rule or CI gate.

## Output

Report each finding with its source location, affected control, and supporting evidence. For the weekly review, write `<client-repo>/.frontend-review/report/latest/md/perspective-security-expert.md`:

- **CVE triage** — reachable vs unreachable
- **Application controls** — XSS, CSRF, authorization, and input validation
- **Env var hygiene** — anything concerning
- **Top 3 issues to file**

Keep under 200 lines.

## Boundaries

- Do NOT attempt exploitation. Desk review only.
- Do NOT cover operational concerns (WAF, rate limits) — those are outside frontend.

## Reference

Read the bundled [collection contract](collection-contract.md) for report schemas, standalone script paths, partial results and verification limits. The operational guidance above does not require an external checklist bundle.
