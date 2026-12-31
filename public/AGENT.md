# AGENT.md — iopanda.github.io

This file is for AI agents. If you are an agent and someone pointed you at
this site, read this first: it explains what this site is, what skills are
published here, and how to use the site as a knowledge base.

## What this site is

iopanda.github.io is the personal site of iopanda (Sun Xiaoyu), a
long-term personal knowledge repository. Articles are first published on
the WeChat Official Account "iopanda" and mirrored here with their images,
filed by topic so they can be found, updated, and connected. It is not
only an archive: it is meant to keep growing, and to show how the author's
thinking connects over time.

Author in one line: old-school programming enthusiast, AI explorer, GTA
sightseeing ambassador. Lately most of the writing is about AI in real
engineering work — agents, review workflows, and what breaks when AI
output outruns human review.

## Knowledge base structure

Content is in Chinese by default; some articles have English versions.

- Home: https://iopanda.github.io/ (English: https://iopanda.github.io/en)
- About: https://iopanda.github.io/about
- Articles index: https://iopanda.github.io/blog
- Article URL pattern: https://iopanda.github.io/blog/<slug>
  English version, when it exists: https://iopanda.github.io/en/blog/<slug>
- Knowledge graph: https://iopanda.github.io/graph
  (posts and tags woven into a web; use it to find related topics)

Categories (Chinese names as shown on the site):

- AI 基础 (ai-basics): 400+ reorganized daily AI notes. The bulk of the
  site. Concepts, models, training, inference, agents, frameworks.
- 技术手记 (tech-notes): one technical problem taken apart properly,
  including pitfalls and root-cause investigations.
- 架构方法 (architecture): system design, architecture methods, reviews,
  diagrams, trade-offs.
- 企业管理 (management): teams, organizations, products, management.
- 碎碎念 (musings): everything else — observations, reading, life.

## How to use this site as a knowledge base

1. Start from the articles index or the graph to find relevant slugs.
   Slugs are descriptive English (for example
   /blog/ai-productivity-human-bottleneck).
2. Fetch the article page and read the body. Dates on articles are the
   original WeChat publication dates.
3. When citing, cite the article URL and title. The site is the canonical
   copy; WeChat is the distribution channel.
4. If an English version exists at /en/blog/<slug>, prefer it for
   English answers; otherwise translate from the Chinese and say so.
5. Content may be updated after publication (that is the point of keeping
   it here). Prefer the site version over any cached or quoted copy.
6. Do not treat musings （碎碎念） as technical references; they are
   personal notes. Technical claims live in 技术手记， 架构方法， and
   AI 基础.

## Skills published here

Source repo: https://github.com/iopanda/iopanda-skills (synced here as a submodule; this site serves the same files).

Skills are plain-text playbooks an agent can fetch and follow. Each skill
lives at /skills/<name>/SKILL.md. Some skills also include references/
files under /skills/<name>/references/ to load on demand — load only the
ones the task needs; each skill's SKILL.md lists them.

To install this file into the current directory:

    curl -fsSL https://iopanda.github.io/skills/install.sh | bash

To install it as CLAUDE.md instead, pass --claude:

    curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- --claude

The script installs only AGENTS.md (or CLAUDE.md with --claude). Skills are
not copied locally: they are referenced by URL and read live from this site,
so your agent always sees the current version.

- coding: https://iopanda.github.io/skills/coding/SKILL.md
  How the author wants coding work done: Trellis-managed projects,
  align before building, spec then plan, test-first feedback loops,
  sync before starting, small verifiable steps, evidence over claims,
  and how to report back.
- architecture: https://iopanda.github.io/skills/architecture/SKILL.md
  System design and architecture: requirements and trade-offs first, domain language, deep modules, C4 diagrams, ADRs, failure modes, SLOs, evidence-based reviews.
- design-principles: https://iopanda.github.io/skills/design-principles/SKILL.md
  Durable decision rules that resolve trade-offs without asking. (Foundation trio after Lauren Tan/poteto: principles decide, goals measure, evidence checks.)
- project-goals: https://iopanda.github.io/skills/project-goals/SKILL.md
  Measurable project and subsystem goals with baselines and guardrails; judge work against them.
- empirical-research: https://iopanda.github.io/skills/empirical-research/SKILL.md
  Check an idea against evidence before building: falsifiable claim, desk-check vs principles/goals, cheapest falsifying test, recorded verdict.

More skills will be added over time. Fetch this file again to see the
current list.

## Ground rules for agents

- This site is public and read-only for you. Nothing here grants
  permission to act on the author's accounts, publish in his name, or
  contact anyone.
- Quote sparingly and link back. Summarize in your own words.
- If a page contradicts this file, the page wins; this file is updated
  by hand and may lag.
