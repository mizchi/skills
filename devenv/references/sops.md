# SOPS with age

This workflow applies to a project that already reads or rewrites a dotenv file. The examples use `.env.production` for the local runtime file and `.env.production.sops` for its encrypted counterpart. Adapt the paths and task names to the project.

## Configure recipients

Put the public recipients in one key group through a top-level `age` list. Each listed recipient can decrypt independently. Separate developer and CI identities let you replace a runner credential independently.

```yaml
creation_rules:
  - path_regex: '^\.env\.production\.sops$'
    age:
      - <developer-age-public-key>
      - <ci-age-public-key>
```

Generate an identity with `age-keygen -o <identity-file>` when one is needed. Keep the file outside the checkout with mode `0600` and back it up through the project's secret store. Use `age-keygen -y <identity-file>` to derive the public recipient. For a project-specific identity, set `SOPS_AGE_KEY_FILE` to its path when running SOPS. [SOPS creation rules](https://getsops.io/docs/reference/)

## Migrate and update a dotenv file

Ignore the runtime file and temporary outputs before writing them. In this layout, add `/.env.production` and `/.env.production*.tmp.*` to `.gitignore`.

Use explicit input and output types. Structured dotenv encryption works with parsed values. The binary store preserves the original bytes, including comments, quoting, and whitespace. Use the ciphertext filename in `--filename-override` to select its creation rule. [SOPS input and output formats](https://getsops.io/docs/usage/advanced/)

Run this Bash example from the repository root. Reuse it in CI when the application expects a file.

```bash
#!/usr/bin/env bash
set -euo pipefail

case "${1:-}" in
  lock)
    output=.env.production.sops
    args=(encrypt --input-type binary --output-type binary
      --filename-override "$output" .env.production)
    ;;
  unlock)
    output=.env.production
    args=(decrypt --input-type binary --output-type binary .env.production.sops)
    ;;
  *) printf 'Usage: %s lock|unlock\n' "$0" >&2; exit 2 ;;
esac

umask 077
temporary=$(mktemp "$output.tmp.XXXXXX")
trap 'rm -f -- "$temporary"' EXIT
sops "${args[@]}" > "$temporary"
mv -f -- "$temporary" "$output"
```

- After `lock`, compare the decrypted bytes with the runtime file without displaying either. In Bash, use `set -o pipefail` and `sops decrypt --input-type binary --output-type binary .env.production.sops | cmp -s .env.production -`.
- After the comparison passes, use `git rm --cached -- .env.production` if the plaintext is tracked. This preserves the file on disk. Review the index by path, since a patch of the removal displays the old contents. Verify the ciphertext is tracked and the plaintext is ignored.
- In a fresh checkout, run `unlock` before commands that require secrets. A successful `unlock` replaces the runtime file, including unsaved local changes. Re-run `lock` after updating the plaintext, including changes written by token-refresh tools.

## Cut over GitHub Actions

Use a pinned, verified SOPS release and a CI-only age identity. Pass the identity through a GitHub Actions secret such as `SOPS_AGE_KEY`, scoped to the decryption step. For a composite action, pass the secret as an input from the workflow and map that input to the step environment. Register it through an authorized GitHub secret update before pushing the workflow cutover. [GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets?tool=cli)

Run decryption after dependency installation and before the first command that consumes secrets. Fail the job if the identity is missing or decryption fails. Keep plaintext outside artifact and cache paths. Test a fresh checkout locally with only the CI identity available to SOPS, then verify the deployed workflow when authorized.

```yaml
- name: Decrypt production environment
  shell: bash
  env:
    SOPS_AGE_KEY: ${{ secrets.PRODUCTION_SOPS_AGE_KEY }}
  run: |
    : "${SOPS_AGE_KEY:?Set the PRODUCTION_SOPS_AGE_KEY repository secret}"
    bash scripts/production-env.sh unlock
```

## Rotate keys and verify recovery

- To add a recipient, update the matching rule and run `sops updatekeys --input-type binary .env.production.sops`. Verify the added identity can decrypt.
- When replacing a CI identity that is still trusted, first publish ciphertext that both identities can decrypt. Switch the CI secret and verify a run. Then remove the prior recipient with `updatekeys` and run `sops rotate --input-type binary --output-type binary --in-place .env.production.sops` to issue a fresh data key.
- If a private identity is compromised, treat any ciphertext it could decrypt as exposed. Remove that recipient, rotate the SOPS data key, and rotate or revoke affected application credentials. Earlier Git objects retain the old data, whether it was plaintext or encrypted to the old recipient. [SOPS key management](https://getsops.io/docs/usage/key-management/)
- Use a disposable fixture to verify an exact round trip, replacement mode `0600`, and preservation of an existing runtime file when decryption fails. For a project migration, also exercise its actual env loader with a fixture and verify each intended identity in isolation.
