# Varlock

Varlock uses `.env.schema` to declare environment variables with `@env-spec` comment decorators. Commit variable names, validation rules, public defaults, and resolver references. At startup, Varlock resolves the values, validates them, and passes them to the application. A project can keep its existing secret provider and environment variable interface. Node projects can also generate types for `varlock/env`. [Schema reference](https://varlock.dev/env-spec/overview/) · [Code generation](https://varlock.dev/guides/code-generation/)

Cloudflare announced on December 2, 2026 that Varlock would remain MIT-licensed and vendor-neutral. Work planned for hosted Varlock is shifting to Cloudflare Secrets Store and configuration on Cloudflare's platform. SOPS-style team vaults are on the roadmap. The existing Workers integration has its own setup guide. [Cloudflare announcement](https://blog.cloudflare.com/varlock-joins-cloudflare) · [Workers integration](https://varlock.dev/integrations/cloudflare/)

## Try it in an existing project

For local development and CI in a pnpm project, add `pnpm add -D --save-exact varlock@1.25.0` and commit the lockfile. Use a runtime dependency if the deployed app imports Varlock or invokes the CLI. For other languages, the standalone CLI can wrap the same application command. The commands below were checked with Varlock 1.25.0 and Node.js 24.22.2. [Installation](https://varlock.dev/getting-started/installation/)

```dotenv
# .env.schema
# ---

# @type=url
API_BASE_URL=https://api.example.com

# @required @sensitive
API_TOKEN=
```

Supply `API_TOKEN` through the existing CI environment or a local override such as a gitignored `.env.local`. Add the same startup wrapper to the project's normal local and CI entry points. [Load and run](https://varlock.dev/reference/cli/load-and-run/)

```sh
pnpm exec -- varlock load --agent
pnpm exec -- varlock run --inject vars -- node app.js
```

`load --agent` masks values marked `@sensitive`. The `run` command exits before launching the app if validation fails. Use `--inject vars` for applications that only read environment variables. Framework integrations that consume the serialized `__VARLOCK_ENV` graph may need the default injection mode. Check the actual entry point with a fixture for both a successful start and a missing required value. [Load and run](https://varlock.dev/reference/cli/load-and-run/)

## Choose where values are stored

- **Existing vault or CI secrets.** Use the project's existing environment injection or a resolver plugin. For example, the 1Password plugin can resolve `op()` references from the schema using desktop auth locally and a service account in CI. [Secrets management](https://varlock.dev/guides/secrets/) · [1Password plugin](https://varlock.dev/plugins/1password/)
- **Device-local overrides.** For an existing ignored file, `pnpm exec -- varlock encrypt --file .env.local` encrypts values declared `@sensitive`. Varlock decrypts the resulting `varlock("local:…")` entries on load using a device-bound key. Keep the override ignored. [Local encryption](https://varlock.dev/guides/local-encryption/)
- **Encrypted values shared through Git.** Use [SOPS with age](sops.md) for ciphertext that multiple developers and CI must be able to decrypt.

## Give agents access to configuration

Give agents the schema and use `load --agent` for validation output. `varlock run` injects real credentials into its child, even with `--inject vars`. Interactive TTY output also bypasses the CLI's stream redaction. [Load and run](https://varlock.dev/reference/cli/load-and-run/)

When an agent or MCP server needs authenticated API calls, the preview credential proxy can give the child placeholder values and substitute real credentials at the proxy for matched, TLS-verified upstreams. Pin the version when using the preview. Use an OS sandbox or container to keep the agent away from the credential sources. The proxy runs locally and defaults to permissive egress. [Credential proxy](https://varlock.dev/guides/proxy/) · [Sandboxing](https://varlock.dev/guides/proxy/sandboxing/)
