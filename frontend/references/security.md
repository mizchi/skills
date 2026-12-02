# Frontend Review — Security

You are performing a frontend security review. The focus areas are:

1. **Static** — risky HTML sinks, environment variable exposure in client bundles
2. **Auth / Authorization** — token storage, route guards, session management
3. **Security invariants** — verify how the application handles untrusted inputs and authorization
4. **Staging environment** — HTTP headers, auth boundaries, cookie flags

## Procedure

Collector reports use a versioned envelope: read values under `data`, inspect `status` and `issues`, and keep missing measurements distinct from zero. See the local collection contract.

1. Run `scripts/audit-security.sh --repo <client-repo>`.
2. Read `raw/security.json`.
3. For each `dangerouslySetInnerHTML` / `v-html` / `.innerHTML =` hit, locate the file and judge whether the input is sanitized.
4. Run the **Authentication & Authorization** review (see below).
5. Run the **Env / Config** review (see below).
6. Review the security invariants below in the source and regression tests.
7. For staging, draft the header checklist.

## Authentication & Authorization Review

### Token storage

Check where access tokens are stored and flag insecure patterns:

| Storage | Risk | Verdict |
|---|---|---|
| `httpOnly` Cookie | JS-inaccessible, XSS-resistant | ✅ Recommended |
| `localStorage` | Readable by any JS on the page — XSS steals it | ⚠ Flag + require XSS mitigations |
| `sessionStorage` | Same XSS risk as localStorage | ⚠ Flag |
| In-memory (module variable) | Lost on reload; only viable in short-lived SPAs | Context-dependent |

- Check whether the refresh token is also stored in `httpOnly` Cookie.
- Check whether the access token lifetime is short (recommended: 15 min – 1 hour).

### Route guards

- Does `ProtectedRoute` (or equivalent) have a **loading state** that prevents a flash of the protected page before auth status resolves?

```tsx
// Bad: no loading state — redirects to /login during initial auth check
if (!user) return <Navigate to="/login" />;

// Good: loading state prevents flash
if (isLoading) return <LoadingSpinner />;
if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} />;
```

- Does the app redirect back to the original page after login (`redirect` / `redirect_to` param)?
- **Server-side authorization** exists for every protected API endpoint — frontend guards alone can be bypassed via DevTools or curl.

### Token refresh

- Does the API client auto-retry on 401 by refreshing the token first?
- Is refresh **deduplicated** so that parallel 401s don't trigger multiple refresh calls?

```ts
let refreshPromise: Promise<string> | null = null;
async function refreshToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = doRefresh().finally(() => { refreshPromise = null; });
  return refreshPromise;
}
```

### Logout

- Does logout call the server endpoint AND clear all client-side state?

```ts
// Required logout sequence:
await api.post('/auth/logout');   // revoke server-side session
queryClient.clear();              // clear TanStack Query cache
authStore.reset();                // clear Zustand / Jotai auth atoms
router.replace('/login');        // navigate away before clearing is dangerous
```

- After logout, does a hard-reload show the previous user's data? (Check: TanStack Query devtools, React state, localStorage)

## Env / Config Review

- **`VITE_` / `NEXT_PUBLIC_` prefixed variables must not contain secrets.** Vite / Next.js embed these into the client bundle — anyone can read them in DevTools.
- **`.env` must not be committed.** Run: `git log --all --full-history -- '*.env'`
- Is `src/config.ts` (or equivalent) the single entry point for env var reads? Direct `import.meta.env.VITE_FOO` calls scattered in components are a review red flag.
- Does `config.ts` throw at startup if a required env var is missing?

```ts
// config.ts — startup-time validation
const requireEnv = (key: string): string => {
  const value = import.meta.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
};
```

- Is `ImportMetaEnv` extended in `vite-env.d.ts` so that unknown `VITE_*` keys are caught by TypeScript?

## Security Invariants

Trace each invariant in source or existing regression tests and record whether it holds, fails, or remains unassessed.

1. **URL input** — values from query parameters render as text or pass through an appropriate sanitizer before reaching an HTML sink.
2. **XSS via form input** — is user-supplied HTML ever rendered with `dangerouslySetInnerHTML` without sanitization?
3. **CSRF** — do state-mutating API calls require a CSRF token or use `SameSite=Strict` cookies?
4. **Auth boundary bypass** — can an unauthenticated `fetch('/api/protected')` return data?
5. **Sensitive data in storage** — does `localStorage.getItem` reveal tokens, PII, or session data?
6. **Client-side-only authorization** — are there role checks in React code that are not mirrored server-side?
7. **Open redirect** — does the `redirect` / `next` login parameter allow arbitrary external URLs?

## Staging Checklist

Draft these for the human to run against the deployed staging URL:

- [ ] `Content-Security-Policy` header is present and restrictive
- [ ] `Strict-Transport-Security` (HSTS) with `max-age ≥ 31536000`
- [ ] `X-Frame-Options: DENY` or `SAMEORIGIN`
- [ ] `X-Content-Type-Options: nosniff`
- [ ] Cookies have `Secure`, `HttpOnly`, `SameSite=Strict` (or `Lax`)
- [ ] `GET /api/me` without a valid session returns 401, not user data
- [ ] `GET /api/admin-only` as a regular user returns 403, not data

## Output

Write `<client-repo>/.frontend-review/report/latest/md/security-review.md` with:

- **Static findings** (risky sinks, env var exposure)
- **Auth / Authorization findings** (token storage, route guard gaps, logout issues)
- **Security invariants** (holds, finding, or unassessed)
- **Staging checklist** (to be executed by the human)
- **Issues to file** (`gh issue create` commands with titles and bodies)

Do NOT execute the `gh issue create` commands yourself — print them for the human.

## Boundaries

- Do NOT attempt actual exploitation. This is a desk review.
- Do NOT run scanners against production URLs.
- Do NOT touch the client source code.
- CVE triage and trend-watch are handled by [Dependencies](dependencies.md).

## Reference

Read the bundled [collection contract](collection-contract.md) for report schemas, standalone script paths, partial results and verification limits. The operational guidance above does not require an external checklist bundle.
