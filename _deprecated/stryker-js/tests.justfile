# Run with: just --justfile _deprecated/stryker-js/tests.justfile test-stryker
test-stryker:
    node --test tests/*.test.mjs

check-skills:
    ruby scripts/validate-skill-frontmatter.rb
    ruby scripts/gen-skill-readme.rb --check

gen-readme:
    ruby scripts/gen-skill-readme.rb
