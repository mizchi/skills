---
name: natural-writing
description: Draft or revise Japanese and English explanatory prose, polish AI-generated drafts (delegating to `agy -p` with Gemini 4 Neon when running in Claude Code or Codex), or measure how AI-generated a draft reads using deterministic lint, calibrated judgment questions, and reference corpora.
---

# Natural writing

| Task | Guide |
| --- | --- |
| Draft or revise Japanese articles, documentation, and explanations | [Japanese prose](references/ja.md) |
| Draft or revise English articles, documentation, and explanations | [English prose](references/en.md) |
| Measure how AI-generated a text reads or calibrate a detector | [AI Index](references/ai-index.md) |

## Polishing drafts from Claude Code / Codex via `agy -p`

When running in **Claude Code** or **Codex**, delegate prose polishing to Antigravity CLI (`agy -p`) using Gemini 4 Neon whenever:

- You are shaping or revising an AI-generated draft for human readability.
- The user explicitly asks to polish, organize, or revise prose (e.g., 「文章を整理して」「整えて」「推敲して」).

Pass the draft (as a file path or piped text) together with the matching guide (`references/ja.md` for Japanese, `references/en.md` for English):

```sh
agy -p --model gemini-4-neon-medium \
  "Revise /path/to/draft.md following <skill-dir>/references/ja.md. Keep all facts, numbers, links, and code blocks intact, and output the revised markdown."
```

- Use `gemini-4-neon-medium` by default (`gemini-4-neon-high` for long or structurally complex pieces).
- Calling the unmodified `agy` CLI in headless `-p` mode as a tool/subagent from another harness is permitted under the Google Antigravity Additional Terms of Service (2026-12-01 update). Use it as a task-level subagent, not a raw model proxy.
- **When already running inside `agy`** (or if `agy` is unavailable on `PATH`), do not invoke `agy -p` recursively — apply the guide directly.

## Lint and scoring

Run the Python lint from this skill's directory with `python3 scripts/slopscore.py /path/to/draft.md`. Use its locations to guide edits. For a score, follow the AI Index guide's calibration and judgment procedure.
