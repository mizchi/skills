#!/usr/bin/env python3
"""Tests for gen_catalog.py and fetch_skill.sh. Run: python3 mizchi-skill/scripts/test_catalog.py"""
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
GEN = os.path.join(HERE, "gen_catalog.py")
FETCH = os.path.join(HERE, "fetch_skill.sh")


def skill(root, name, desc):
    os.makedirs(os.path.join(root, name), exist_ok=True)
    with open(os.path.join(root, name, "SKILL.md"), "w") as f:
        f.write(f"---\nname: {name}\ndescription: {desc}\n---\n\n# {name}\n")


def repo(tmp):
    root = os.path.join(tmp, "skills")
    skill(root, "alpha", "Use when deploying alpha things.")
    skill(root, "tool-practice", "Use when working with the tool.")
    os.rename(os.path.join(root, "tool-practice"), os.path.join(root, "tool"))
    skill(os.path.join(root, "category"), "nested", "Use when working with a nested skill.")
    skill(root, "beta", "Use when testing beta. " + "Long detail. " * 40)
    skill(root, "gamma-meta", "Meta-skill. Invoke ONLY when the user explicitly asks for gamma.")
    skill(root, "mizchi-skill", "The router itself.")
    skill(root, "delta-opt", "Use for Nix. Use devbox only when the project already uses it or the user explicitly selects it.")
    skill(os.path.join(root, "_tmp_upstream"), "zeta", "Private draft.")
    with open(os.path.join(root, "README.md"), "w") as f:
        f.write("# skills\n\n## Skills\n\n### Deploy\n\n| Skill | Install path | Description |\n| --- | --- | --- |\n"
                "| [alpha](alpha/) | `alpha` | Ship alpha to production. |\n\n## Tools\n\nnot skills\n")
    os.makedirs(os.path.join(root, "skills", "references"))
    with open(os.path.join(root, "skills", "references", "catalog.md"), "w") as f:
        f.write("| T1 | tool-practice | `mizchi/skills/tool` | A shorter install path |\n"
                "| T1 | external | `owner/repo/path` | An external skill |\n")
    with open(os.path.join(root, ".gitignore"), "w") as f:
        f.write("private-skill/\n")
    skill(root, "private-skill", "Private local skill.")
    subprocess.run(["git", "init", "-q", root], check=True)
    subprocess.run(["git", "-C", root, "add", "."], check=True)
    return root


class Catalog(unittest.TestCase):
    def gen(self, root, *extra):
        return subprocess.run([sys.executable, GEN, "--root", root, *extra], capture_output=True, text=True)

    def test_lists_every_skill_once_with_short_descriptions(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            r = self.gen(root, "--stdout")
            self.assertEqual(r.returncode, 0, r.stderr)
            out = r.stdout
            self.assertIn("### Deploy", out)
            self.assertIn("| `alpha` | Ship alpha to production. |", out)  # README wording wins
            self.assertIn("`beta`", out)  # not in README: from SKILL.md, shortened
            beta = next(l for l in out.splitlines() if "`beta`" in l)
            self.assertLess(len(beta), 260)
            self.assertNotIn("`mizchi-skill`", out)  # not itself
            self.assertNotIn("zeta", out)  # only directories with SKILL.md
            self.assertEqual(out.count("`alpha`"), 1)
            self.assertIn("| `tool-practice` | Use when working with the tool. |", out)
            self.assertNotIn("| `tool` |", out)
            self.assertNotIn("| `nested` |", out)
            self.assertNotIn("private-skill", out)

    def test_marks_explicit_only_skills(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = self.gen(repo(tmp), "--stdout").stdout
            gamma = next(l for l in out.splitlines() if "`gamma-meta`" in l)
            self.assertNotIn("explicit only", next(l for l in out.splitlines() if "`delta-opt`" in l))
            self.assertIn("explicit only", gamma)
            alpha = next(l for l in out.splitlines() if "`alpha`" in l)
            self.assertNotIn("explicit only", alpha)

    def test_relative_readme_links_become_plain_text(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            with open(os.path.join(root, "README.md"), "w") as f:
                f.write("# skills\n\n## Skills\n\n### Deploy\n\n| Skill | Install path | Description |\n| --- | --- | --- |\n"
                        "| [alpha](alpha/) | `alpha` | Ship alpha. [Cheat sheet](alpha/SKILL-ja.md), "
                        "[spec](https://example.com/spec). |\n")
            out = self.gen(root, "--stdout").stdout
            alpha = next(l for l in out.splitlines() if "`alpha`" in l)
            # The catalog lives in mizchi-skill/references/, where README-relative links do not resolve.
            self.assertIn("Ship alpha. Cheat sheet, [spec](https://example.com/spec).", alpha)
            self.assertNotIn("SKILL-ja.md", alpha)

    def test_check_mode_detects_a_stale_catalog(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            os.makedirs(os.path.join(root, "mizchi-skill", "references"))
            self.assertEqual(self.gen(root).returncode, 0)
            self.assertEqual(self.gen(root, "--check").returncode, 0)
            skill(root, "delta", "Use when delta.")
            subprocess.run(["git", "-C", root, "add", "delta/SKILL.md"], check=True)
            self.assertEqual(self.gen(root, "--check").returncode, 1)

    def test_check_rejects_wrong_local_install_paths(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            self.assertEqual(self.gen(root).returncode, 0)
            self.assertEqual(self.gen(root, "--check").returncode, 0)
            cases = [
                ("README.md", "| `alpha` |", "| `beta` |", "alpha"),
                ("skills/references/catalog.md", "`mizchi/skills/tool`", "`mizchi/skills/tool-practice`", "tool-practice"),
                ("skills/references/catalog.md", "| external | `owner/repo/path`", "| private-skill | `mizchi/skills/private-skill`", "private-skill"),
            ]
            for relative, original, wrong, name in cases:
                with self.subTest(source=relative):
                    source = os.path.join(root, relative)
                    with open(source) as f:
                        content = f.read()
                    with open(source, "w") as f:
                        f.write(content.replace(original, wrong))
                    result = self.gen(root, "--check")
                    self.assertEqual(result.returncode, 1)
                    self.assertIn(relative, result.stderr)
                    self.assertIn(name, result.stderr)
                    with open(source, "w") as f:
                        f.write(content)


class Fetch(unittest.TestCase):
    def test_finds_a_shortened_directory_by_skill_name(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = os.path.realpath(tmp)
            root = repo(tmp)
            env = dict(os.environ, MIZCHI_SKILLS_DIR=root, HOME=tmp)
            for source in (root, os.path.join(tmp, ".claude", "skills")):
                with self.subTest(source=source):
                    if source != root:
                        os.makedirs(source)
                        os.rename(os.path.join(root, "tool"), os.path.join(source, "tool"))
                    r = subprocess.run(["bash", FETCH, "tool-practice"], capture_output=True, text=True, env=env, cwd=tmp)
                    self.assertEqual(r.returncode, 0, r.stderr)
                    self.assertEqual(r.stdout.strip(), os.path.join(source, "tool"))

    def test_prints_the_skill_directory_from_a_local_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            env = dict(os.environ, MIZCHI_SKILLS_DIR=root, HOME=tmp)
            r = subprocess.run(["bash", FETCH, "alpha"], capture_output=True, text=True, env=env)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(r.stdout.strip(), os.path.join(root, "alpha"))

    def test_prefers_an_installed_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp)
            skill(os.path.join(tmp, ".claude", "skills"), "alpha", "installed")
            env = dict(os.environ, MIZCHI_SKILLS_DIR=root, HOME=tmp)
            r = subprocess.run(["bash", FETCH, "alpha"], capture_output=True, text=True, env=env, cwd=tmp)
            self.assertEqual(os.path.realpath(r.stdout.strip()), os.path.realpath(os.path.join(tmp, ".claude", "skills", "alpha")))

    def test_unknown_skill_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, MIZCHI_SKILLS_DIR=repo(tmp), HOME=tmp)
            for name in ("nope", "zeta", "nested"):
                r = subprocess.run(["bash", FETCH, name], capture_output=True, text=True, env=env)
                self.assertNotEqual(r.returncode, 0)
            r = subprocess.run(["bash", FETCH, "../alpha"], capture_output=True, text=True, env=env)
            self.assertNotEqual(r.returncode, 0)


if __name__ == "__main__":
    unittest.main()
