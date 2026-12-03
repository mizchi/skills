set shell := ["bash", "-euo", "pipefail", "-c"]
set positional-arguments

test:
    node --test disk-cleanup/scripts/survey_test.mjs tools/nix-storage/nix-storage_test.mjs

survey:
    node disk-cleanup/scripts/survey.mjs

nix-audit *args:
    node tools/nix-storage/nix-storage.mjs audit "$@"

nix-clean *args:
    node tools/nix-storage/nix-storage.mjs clean "$@"
