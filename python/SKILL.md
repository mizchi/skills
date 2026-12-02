---
name: python
description: Use when maintaining Python command-line helpers for repository checks, JSON reports, or CI, including interpreter selection and standalone regression tests.
---

# Python

Use the interpreter and dependency runner already pinned by the project. Run a helper with `python3 path/to/script.py` when the repository distributes it as a standard-library-only script.

- Keep helpers that ship with a skill executable by path from the target checkout. Resolve bundled resources from `Path(__file__).resolve().parent`; take input and output paths as arguments when they belong to the target project.
- Keep JSON or TSV output on stdout and diagnostics on stderr. Check schema versions, required fields, and numeric inputs before generating reports or touching an output file.
- Exercise CLI behavior in a temporary directory. Assert stdout or the output file and the exit code for a valid case and an invalid case. For a stdlib test module with a `unittest.main()` entry point, run `python3 path/to/test_script.py` from the checkout root and exercise the CLI once from another directory when paths matter.
