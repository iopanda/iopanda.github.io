var e=`---
title: "Code agents: loop architecture and guardrails"
date: 2026-09-03
category: ai-basics
summary: How code retrieval, sandboxed execution, and test feedback form a code agent's loop, and why its deliverable demands the thickest guardrails.
tags: [ai-agent]
keywords: [code agent, sandboxed execution, test feedback loop, code retrieval, diff review]
draft: false
---

A code agent differs from a code-generation tool in its deliverable. A generation tool returns text; the user copies, compiles, and validates it. A code agent runs a locate-modify-verify cycle inside a repository and delivers a repository change that tests have proved usable. The change appears as file writes and process execution, so it carries side effects and requires stronger guardrails.

This section examines the three components of the loop—code retrieval, sandboxed execution, and test feedback—along with the permission and sandbox designs of Claude Code and GitHub Copilot, and the risks that follow from executable code. The central conclusion is that tests provide objective evidence for a code agent, while its autonomy must be supported by sandboxing, permission modes, and human review.

## Deliverable and tool boundaries

A code agent repeatedly runs the cycle locate, modify, verify, and relocate in a repository context, moving a change from generation to test-proven usability. Its boundary with adjacent tools follows from the output and from who moves and verifies it.

| Tool | Output | Who moves and verifies |
|---|---|---|
| Code completion | a few lines at the cursor | the human |
| Chat-generated code | a block of code text | human copies, human compiles |
| CI or test bot | a report | human edits the code |
| Code agent | verifiable repository change | agent closes the loop, human reviews the diff |

The last row is the key difference. A wrong text can be withdrawn; a wrong side effect may already have polluted the repository or triggered external actions. Every step can also be recorded and replayed, which makes the code agent the most objectively evaluable of the four shapes: test output provides deterministic feedback, and trajectories and regression evaluation (3.10.2.7) can use those records directly.

One-shot generation fails in code tasks for three recurring reasons. The output may contain invented structure or APIs because the text was never compiled; the edit may land in the wrong place in a large repository when retrieval is missing; and the generation has no feedback, so a single output cannot prove itself correct. Tests supply the third element: if they run and assertions pass, the result is accepted; if they fail, the error output provides the most precise failure signal.

## Loop architecture and three components

A code agent's loop is wrapped by human-set goals and acceptance criteria, with a bounded number of rounds in the agent loop.

\`\`\`text
┌───────────── human: goal + acceptance criteria (tests) ─────────────┐
│  ┌──────────── agent loop (at most N rounds) ────────────────────┐  │
│  │ 1. code retrieval: search/read files, locate the edit site    │  │
│  │ 2. generate diff -> (high risk) request human confirmation     │  │
│  │ 3. sandbox execution: tests and build, killed on timeout       │  │
│  │ 4. read feedback: failure loops to 2; pass outputs the change  │  │
│  └───────────────────────────────────────────────────────────────┘  │
│  guardrail band: least privilege | timeout+budget | isolation | audit│
└─────────────────────────────────────────────────────────────────────┘
\`\`\`

Each component has one responsibility. Code retrieval answers where to edit: keyword search, symbol references, and semantic search narrow the target into a scoped context, and the principle is to take files on demand and avoid pouring in the whole repository, whose size is often several orders of magnitude larger than the context window. Sandboxed execution answers whether the code may run: isolation runs from hard to soft—containers or virtual machines, an OS sandbox with filesystem and network-proxy domain allowlists, and a temporary directory plus timeout. The minimum discipline is to set a timeout, keep the network closed by default, and rebuild dependencies in isolation. Test feedback answers whether the result is correct: failure, modification, and passing tests form an iteration that ends when the tests pass or the round limit is reached; the feedback must be structured and name the failing case, assertion value, and traceback line, because a model cannot locate a problem in output it cannot parse. A green test run does not authorize a merge either; the change still goes to human review.

Within the shape classification, a code agent defaults to task-level plus an automatic gate: tests provide automatic acceptance, a human reviews the diff before merge, and dangerous commands fall back to assistive with confirmation for each command. The teaching-assistant grading case is a minimal instance of the loop: a student submits \`geometry.py\` and visible tests, the assistant runs the tests in a sandbox copy, locates the failing line, and produces comments and suggestions without touching the student's repository. The permission design makes the student repository read-only, the comment file writable, and the comments and grade subject to human review.

## Permissions and sandboxing in real products

Claude Code and the Copilot family provide two representative designs.

| Dimension | Claude Code (local CLI) | Copilot family (in-IDE or cloud) |
|---|---|---|
| Where it runs | terminal CLI on the developer machine or in a container or VM | VS Code agent mode pairs inside the IDE; the cloud coding agent works asynchronously in GitHub Actions |
| Tool surface | read, edit, search, Bash, WebFetch, MCP | file editing, built-in terminal commands, test output watching; extensible through MCP |
| Permission model | plan (read-only planning), acceptEdits (auto-approves file edits and common filesystem commands), auto (a classifier model reviews actions), plus allow/deny/ask rules | agent mode edits and runs commands, showing each command so the human can modify it; the cloud agent can push only to the copilot/ branch it creates and delivers a pull request for review |
| Sandbox | the Bash sandbox writes only to allowlisted paths such as the working directory, and network access passes through a domain-filtering proxy; unattended runs add a container or VM | the IDE terminal inherits local permissions; the cloud runs in an isolated environment |
| Feedback loop | errors are fed back, the edit is retried until tests pass; checkpoints can be rolled back | watches terminal and test output to correct itself; commands support timeouts |
| Human gate | high-risk commands and new domains need confirmation; permission-skipping flags are only advised in isolated environments | humans review commands, and humans approve the pull request merge |

Both products place autonomous execution behind guardrails. Claude Code relies on its sandbox, classifier, and permission modes; Copilot relies on command review, an isolated environment, and the pull-request gate. Neither offers unguarded full autonomy; each increase in autonomy is paid for by a stricter guardrail.

## Risk inventory and guardrails

Executable code means high privilege. In a question-answering setting the same model can at worst produce incorrect text; in a code agent it can delete files or push an erroneous commit. A code agent therefore occupies the highest tool-privilege category in the shape classification and carries the thickest guardrail band.

| Risk | Consequence | Guardrail |
|---|---|---|
| Prompt injection (instructions hidden in README, issue, or web text) | the agent executes an attacker's command | sandbox backstop, high-sensitivity tools authorized by source |
| Infinite loop (edit, fail, edit) | budget consumption, repository damage | iteration cap, budget cap, command timeout |
| Dependency poisoning | malicious scripts run when dependencies install | network allowlist, internal package source, dependency lock |
| Destructive operation | file deletion, accidental push | deny rules, protected paths, human confirmation |
| Context bloat | the whole repository fills the context window | retrieval-based file loading on demand |

Prompt injection requires separating trust sources. README, issue, or web text shares a context with user instructions, so the model may call tools in line with an attacker's intent; defenses include the sandbox backstop, source-based authorization for high-sensitivity tools, and isolation of repository text. The remaining risks are addressed accordingly: iteration, budget, and command timeouts contain infinite loops; network allowlists, internal sources, and dependency locks limit dependency poisoning; deny rules, protected paths, and human confirmation block destructive operations; and retrieval-based loading addresses context bloat.

## A minimal loop and the ceiling of test coverage

The program below compresses the three components into about one hundred lines. It creates a sandbox copy in the system temporary directory, runs the tests, reads the errors, applies patches, and iterates at most five rounds. A real system would let a large language model decide the patch; this program uses a rule-based stand-in so that it can run offline.

\`\`\`python
# code_agent_demo.py -- a minimal code agent: sandboxed execution + test feedback loop (pure Python 3, no dependencies)
import os
import subprocess
import tempfile
from pathlib import Path

GEOMETRY_BUGGY = """\\
def area_of_rect(width, height):
    return width + height

def perimeter_of_rect(width, height):
    return width * height
"""

TESTS = """\\
import unittest
from geometry import area_of_rect, perimeter_of_rect

class GeometryTest(unittest.TestCase):
    def test_area(self):
        self.assertEqual(area_of_rect(3, 4), 12)

    def test_perimeter(self):
        self.assertEqual(perimeter_of_rect(3, 4), 14)

if __name__ == "__main__":
    unittest.main()
"""

# Model stand-in rules: failure marker -> old snippet -> new snippet (a real system lets the LLM decide)
FIX_RULES = [
    ("FAIL: test_perimeter",
     "def perimeter_of_rect(width, height):\\n    return width * height",
     "def perimeter_of_rect(width, height):\\n    return 2 * (width + height)"),
    ("FAIL: test_area", "return width + height", "return width * height"),
]

def make_workspace():
    """Build the sandbox: copy the student repo into the system temp dir so it can be broken freely."""
    workdir = Path(tempfile.mkdtemp(prefix="agent_sandbox_"))
    (workdir / "geometry.py").write_text(GEOMETRY_BUGGY, encoding="utf-8")
    (workdir / "test_geometry.py").write_text(TESTS, encoding="utf-8")
    return workdir

def run_tests(workdir, timeout=10):
    """Sandboxed run: killed on timeout; a real system swaps in a container/OS sandbox plus a network allowlist."""
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")  # no bytecode cache: prevents running stale code edited within the same second
    try:
        proc = subprocess.run(
            ["python3", "-m", "unittest", "-v", "test_geometry"],
            cwd=str(workdir), capture_output=True, text=True, timeout=timeout,
            env=env)
        return {"ok": proc.returncode == 0, "timed_out": False,
                "output": proc.stdout + proc.stderr}
    except subprocess.TimeoutExpired as exc:
        return {"ok": False, "timed_out": True, "output": str(exc)}

def decide_fix(test_output):
    """Turn an error into a patch: pick a rule by failure marker; in a real system this step is the LLM's thought."""
    for trigger, old, new in FIX_RULES:
        if trigger in test_output:
            return old, new
    return None, None

def apply_patch(workdir, old, new):
    """Apply the patch to the sandbox copy; a real system emits a diff for human review first."""
    path = workdir / "geometry.py"
    source = path.read_text(encoding="utf-8")
    if old not in source:
        return False
    path.write_text(source.replace(old, new, 1), encoding="utf-8")
    return True

def main():
    workdir = make_workspace()
    max_attempts = 5
    print("sandbox: %s" % workdir)
    for attempt in range(1, max_attempts + 1):
        result = run_tests(workdir, timeout=10)
        if result["timed_out"]:
            print("round %d: tests timed out and were truncated; aborting the round (a real system bills the budget and alerts)" % attempt)
            return 2
        if result["ok"]:
            print("round %d: all tests pass - loop converged, change handed off for human review" % attempt)
            return 0
        print("round %d: tests failed, reading the error to locate the bug..." % attempt)
        old, new = decide_fix(result["output"])
        if old is None or not apply_patch(workdir, old, new):
            print("no repair strategy applies, escalating to a human - a model should not keep guessing")
            return 3
        print("  replaced %r with %r" % (old.splitlines()[-1].strip(), new.splitlines()[-1].strip()))
    print("still failing after %d rounds, suspending for a human" % max_attempts)
    return 1

if __name__ == "__main__":
    raise SystemExit(main())
\`\`\`

The first two rounds each fail once and apply one patch, and the third round passes completely. Adding a \`time.sleep(20)\` case to \`TESTS\` causes the first round to be cut off by \`timeout=10\` with exit code 2, which exercises the timeout path. Changing \`width + height\` to \`width / height\` in \`GEOMETRY_BUGGY\` makes no rule match and yields exit code 3, the escalation path. A model should not keep guessing, and that discipline is harder to maintain than getting the fix right.

Test coverage is the ceiling on loop quality. Behavior the tests omit is invisible to the agent and the user alike, so a passing run shows only that the current change did not trigger an existing assertion, not that the repository is correct. Several signals help with diagnosis: repeated failure at the same location usually means the feedback is unstructured and the model never read the real assertion value; passing in the sandbox while failing on the host usually means dependency or environment drift, which calls for dependency locking and an image identical to CI; an immediate timeout usually means a loop or a network wait in the tests; suspicious instruction text in the repository should be treated as prompt injection. When a refactor spanning dozens of files exceeds a single agent's context, it belongs to planning and decomposition or multi-agent collaboration rather than an extended loop. Context is a budget, and the more it contains, the more likely the model loses its way in the middle.

## Key points

- A code agent delivers a repository change validated by tests, with side effects on files and processes.
- Code retrieval locates the edit site, sandboxed execution constrains the environment, and test feedback provides an objective verdict.
- A passing test run covers only existing assertions; it does not prove that the repository or the goal is correct.
- Claude Code constrains autonomy with permission modes, sandboxing, and a classifier, where acceptEdits auto-approves file edits; Copilot relies on command review, isolation, and the pull-request gate.
- Each increase in autonomy requires a stricter guardrail to carry the associated risk.
`;export{e as default};