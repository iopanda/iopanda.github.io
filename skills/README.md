# iopanda-skills

Skills I use myself, curated and open-sourced. Each skill is a plain-text
playbook an AI agent can fetch and follow; some include `references/`
files to load on demand.

- **coding** — how coding work should be done: align before building,
  spec then plan, test-first feedback loops, Trellis-managed projects.
- **architecture** — system design: requirements and trade-offs first,
  domain language, deep modules, C4 diagrams, ADRs, failure modes, SLOs.
- **design-principles** — durable decision rules that resolve
  trade-offs without asking.
- **project-goals** — measurable goals with baselines and guardrails.
- **empirical-research** — check an idea against evidence before building.

The last three follow Lauren Tan's (poteto) foundation trio:
principles decide, goals measure, evidence checks.

## Install

One file into your project; skills are referenced by URL and read live
from the site, always the current version:

```bash
curl -fsSL https://iopanda.github.io/skills/install.sh | bash
# Claude Code:
curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- --claude
```

Index and knowledge base: https://iopanda.github.io/AGENT.md

This repo is the source of truth; it is synced into
[iopanda.github.io](https://iopanda.github.io/skills/) as a git submodule.
