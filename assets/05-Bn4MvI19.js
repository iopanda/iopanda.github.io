var e=`---
title: Pi among six agent implementations: an eight-dimension comparison
date: 2026-09-03
category: ai-basics
summary: An eight-dimension comparison of Pi, Codex, Hermes, Claude Code, OpenCode, and Copilot, with reusable design practices and pitfalls.
tags: [ai-agent, pi-source]
keywords: [eight-dimension framework, agent implementations, minimal core, permission guardrails, extension mechanism]
draft: false
---

The earlier articles examined Pi through its source structure, loop, context, and extension system. The final step places it among peer implementations. The comparison covers six agents on the same eight-dimension framework, assigns Pi a score with evidence for each dimension, and collects design practices worth reusing and trade-offs worth avoiding. Scores summarize; each one carries a verifiable reference.

## The framework and six objects

The eight dimensions are source structure and entry point, agent loop implementation, context construction, tool system, memory system, protocols and extensions, evaluation and quality, and safety design. Every review unit in the series uses this set of dimensions, and the earlier Pi articles supply one answer per dimension. The comparison places those answers side by side.

| Object | Positioning | Design signature |
|---|---|---|
| Pi | minimal, extensible terminal coding agent (this series) | a minimal core with four tools and capability externalised into extensions |
| Codex | open-source CLI in a Rust and TypeScript dual stack | a Rust core of more than 80 crates with a three-state sandbox |
| Hermes | full-stack Python self-evolving agent | skills, memory, and user profiles as mutable runtime assets |
| Claude Code | closed-source core with an open-source SDK shell | permissionMode, hooks, and SKILL.md built into the product |
| OpenCode | TypeScript monorepo community agent | a plugin ecosystem, built-in LSP, and build/plan agents |
| GitHub Copilot | platform family of coding agents | an asynchronous Issue-to-PR workflow on a cloud agent with platform guardrails |

The comparison follows one discipline: Pi claims use the source locations verified in the earlier articles, while claims about other implementations quote only their own READMEs and are marked "see XX README". Source-level inferences are reserved for the Pi side.

## Scores and evidence

Two orientations rest on opposite bets. A minimal core with externalised extensions bets that a small default surface is predictable, auditable, and readable end to end. A full-featured core bets on immediate usability and completeness. Scoring each dimension measures how well an implementation fulfils its own orientation; the total is not a ranking. Pi scores low on safety because the README explicitly states that no built-in permission system exists, which is a deliberate trade-off. It scores high on protocols and extensions because the extension surface is where it invests.

| Dimension | Pi's answer and reference | Score | Comparison (see each agent's README) |
|---|---|---|---|
| Source structure and entry | ten-package monorepo, a 21-line cli.ts, and a startup chain readable in one pass | ★★★★★ | Codex: 80+ crates in two stacks; Hermes: full-stack Python; Claude Code and Copilot: closed core |
| Agent loop | two straight layers: tool batches plus follow-up below, retry, compaction, and resume above | ★★★★☆ | Codex ends a turn on a done event; OpenCode has build/plan agents; Copilot iterates across turns |
| Context construction | minimal system prompt, JSONL session tree, and compaction | ★★★★☆ | Codex auto-discovers and concatenates AGENTS.md; Claude Code injects skills on demand |
| Tool system | four default tools with TypeBox schemas as contracts | ★★★★☆ | Codex executes in a three-state sandbox; OpenCode ships LSP |
| Memory system | the session tree carries archival memory; long-term memory and RAG stay in extensions | ★★★☆☆ | Hermes combines FTS5 search, summaries, and profiles; Copilot keeps cloud session logs |
| Protocols and extensions | 36 on() events in six groups for this snapshot, four resource layers, 85 examples | ★★★★★ | OpenCode's TypeScript plugin ecosystem; Hermes skills and MCP; Claude Code hooks |
| Evaluation and quality | an evals package, type-checked examples, and no large public benchmark suite | ★★★☆☆ | Hermes generates trajectories; Copilot reviews code and runs security checks automatically |
| Safety design | no built-in permission system, full process authority by default; supply-chain hardening contrasts with container-based boundaries | ★★☆☆☆ | Codex three-state sandbox; Claude Code permissionMode; Copilot platform isolation |

The total is 30 out of 40. The distribution says more than the sum: full marks on readability and extension surface, and the lowest score on safe defaults. That distribution projects the minimal-core-with-externalised-extensions philosophy, moving complexity from the core to the event surface and safety responsibility from the core to users and containers.

Two corrections apply when reading the table. A low score for memory or safety often reflects externalisation, so the exit path must be checked; and descriptions of other agents come from their READMEs, so capabilities of closed-source products are limited to documentation and observed behavior. Among the six objects, Pi and Codex both claim minimalism, with opposite emphasis. Codex rewrites the core in Rust for a single binary and low latency and builds the sandbox into the kernel; Pi reduces the core to the loop and four tools and externalises sandboxing, permissions, and subagents into examples.

## Scale, attention, and maintenance discipline

According to the 2026-09 review recorded in this unit's README, Pi's repository has reached the hundred-thousand-star range, while Codex sits near 121,000 and OpenCode near 203,000. The difference lies in code volume rather than stars: Codex spans more than 80 crates, OpenCode is a large TypeScript monorepo, and Pi's core fits in five articles; its largest file, \`agent-session.ts\`, is about 3515 lines.

Stars measure attention, not complexity. The extension system absorbs feature demand, and the 85 examples act as its transfer point. A small codebase requires counter-discipline: CONTRIBUTING.md auto-closes issues and pull requests from new contributors by default, with maintainers reviewing daily; AGENTS.md forbids backward compatibility and restricts TypeScript syntax. Refusing growth is written into the development process rather than left to maintainer willpower.

Readability end to end is a product feature. For users and security auditors, readable means verifiable, without black boxes or closed-source traps. High attention combined with no built-in permissions also leaves new users most exposed, which leads directly to the two design pitfalls below.

## Four practices worth reusing

The first practice is a minimal system prompt. The template holds only an identity, the tool list, two fixed guidelines, and the working directory; project context and skills enter as appended blocks without modifying the template. Resident instructions stay short and context space goes to real conversation. The implementation starts with a core template under ten lines, then adds an append mechanism (\`system-prompt.ts\`).

The second is a tree-shaped session. One JSONL file forms an append-only tree in which entries carry \`{type, id, parentId, timestamp}\`. Branching moves the leaf, rewinding moves a pointer, and compaction performs one independent LLM call plus a compaction entry. Session requirements involving rewinding and branching come out cleaner than copying the whole log (\`session-manager.ts\`).

The third is TypeBox validation. The parameter schema is the contract; runtime validation performs \`Value.Convert\` and \`Check\`, and a failure becomes an \`isError\` tool result fed back to the model instead of an exception. execute always receives validated arguments, so tools need no repeated type branching (\`read.ts\`, \`write.ts\`, \`validation.ts\`).

The fourth is the extension event surface. Design the feature list as an event list: 36 \`on()\` events in this snapshot cover session, agent, tool, model, input, and resource groups, supported by registries for tools, commands, shortcuts, flags, and renderers. The core keeps the main loop and the smallest tool set, and policies for permissions, planning, and subagents become event consumers. The 34 lines of permission-gate demonstrate how to build a security gate from the \`tool_call\` event.

## Two designs to avoid

The first is the absence of default permission guardrails. The default four tools include bash, and the process runs with the full authority of the launching user; the official boundary is containerisation through Gondolin, Docker, or OpenShell. permission-gate is one of 85 examples and does not exist unless installed. Production deployments should containerise directly or adopt default guardrails such as Codex's default read-only sandbox, Claude Code's permissionMode, or Copilot's platform isolation. A guardrail has to exist in the default configuration; it cannot depend on users actively searching for extensions.

The second is the discovery cost of assembling extensions. The core has four tools, while plan mode, subagents, sandboxes, and permissions all live in examples; the loader scans one directory level and provides no registry. Users who do not know these extensions exist cannot use them, and the team risk is that most members run four tools and assume that is the full feature set. A mitigation is a team-maintained list of essential extensions and preset configuration shipped with the repository, turning discovery cost into a one-time team asset.

## Conclusion and key points

| Object | Conclusion | Lesson for Pi |
|---|---|---|
| Pi | minimal core plus extension event surface, readable and self-extensible | — |
| Codex | a minimalist Rust CLI builds the sandbox into the kernel | the default read-only sandbox is worth adopting without externalising everything |
| Hermes | memory and skills are mutable runtime assets | beyond dynamic context, a loop that learns during operation is worth borrowing |
| Claude Code | closed-source full features with permissionMode gates | the default approval model and hooks event surface are de facto standards |
| OpenCode | TypeScript plugin ecosystem with built-in LSP | plugin discovery and distribution address the assembly cost |
| Copilot | cloud agent with platform guardrails and PR checkpoints | asynchronous workflows and automatic security checks suit platform scenarios |

A small core buys readability, auditability, and an extension surface at the cost of safe defaults and discovery. On an individual development machine, container cost is low and the trade can hold. On a shared team workstation, the absence of default guardrails is equivalent to default risk. The deployment context has to be settled before choosing.

Key points:

- Pi scores 30/40 on the eight dimensions, highest on readability and extension surface and lowest on safe defaults; the distribution matches its minimal-core orientation.
- Hundred-thousand-star attention is a popularity metric; the small codebase is maintained through contribution gates, extension absorption of demand, and maintenance discipline.
- Reusable designs include the minimal system prompt, tree-shaped session, TypeBox validation, and extension event surface, each with a source reference.
- Designs to avoid include missing default guardrails, which call for a default sandbox or platform isolation, and assembly discovery cost, which calls for a team extension list.
- A small core buys readability, auditability, and extension capacity; it costs safe defaults and discovery, so individual and team settings call for separate judgement.
`;export{e as default};