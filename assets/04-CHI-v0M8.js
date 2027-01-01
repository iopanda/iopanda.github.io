var e=`---
title: Pi's design philosophy: the refusal list, trust model, and supply-chain hardening
date: 2026-09-03
category: ai-basics
summary: Pi's six refused features, its full-process-authority trust model, and the supply-chain, compatibility, and example-as-contract discipline behind that minimal core.
tags: [ai-agent, pi-source]
keywords: [minimal core, refusal list, trust model, supply-chain hardening, project trust]
draft: false
---

Pi defines itself as a minimal terminal coding harness whose core stays small. Smallness is a means rather than an end, and its concrete product is an explicit refusal list: MCP, subagents, plan mode, permission prompts, background bash, and built-in to-do lists are absent by decision, not because they remain unfinished. The author's blog and the repository also state the price of that decision. The process runs with the full authority of the launching user, while the dependencies that enter it are pinned and reviewed. The sections below describe the trade through the refusal list, the trust model, the supply-chain controls, and the development rules that keep the core small.

## The refusal list and replacement paths

By default the model receives four tools.

\`\`\`ts
const defaultActiveToolNames = this._baseToolsOverride
    ? Object.keys(this._baseToolsOverride)
    : ["read", "bash", "edit", "write"];
\`\`\`

Each of the six refused features has a replacement path.

| Not built in | Replacement | Source |
|---|---|---|
| MCP | CLI tools with a README, disclosed only when needed | author's blog |
| Subagents | bootstrap \`pi --print\` through bash, or use a tmux session | author's blog |
| Plan mode | write PLAN.md and explore read-only with \`pi --tools read,grep,find,ls\` | author's blog |
| Permission prompts | containerisation in three official modes, or the permission-gate extension example | README |
| Background bash | tmux | author's blog |
| Built-in to-dos | a TODO.md file, or the todo.ts extension example | author's blog, extension documentation |

The six omissions fall into three cost categories. To-dos, planning, and background processes are state and process management, which the author assigns to the filesystem, the terminal, and the operating system; a harness calls those systems rather than storing their state. MCP is an integration cost made of protocol complexity and per-session token overhead. Subagents and plan mode impose a loss of observability, which the author repeatedly describes as zero visibility.

The MCP cost has concrete measurements. Playwright MCP exposes 21 tools and costs 13.7k tokens, while Chrome DevTools MCP exposes 26 tools and costs 18k tokens; the author reports that the two consume 7% to 9% of the context window before a session begins. The proposed replacement is a CLI tool with a README that the model reads when needed. When MCP integration remains necessary, mcporter can wrap a server as a CLI.

## Complexity and observability

Two arguments recur throughout the design. Complexity is a liability: every built-in feature needs maintenance, tests, and documentation, and a feature unused by eighty percent of users produces cost without return; removing it keeps the core readable by one person. Observability comes first: subagents dispatched by an orchestrator inside plan mode are invisible, and background bash process state cannot be queried. A TODO.md, PLAN.md, or tmux session lives on disk or in the terminal, which the author describes as full observability over everything.

The author uses Claude Code as a counterpoint, calling it "a spaceship with 80% of functionality I have no use for" and noting that its system prompt and tool definitions change with every release, which disrupts his workflow. Pi's system prompt plus all tool definitions stay below 1000 tokens. Relative to the minimal ReAct skeleton, four tools suffice to close the loop: read and bash observe, edit and write act. Everything beyond that is enhancement, and Pi moves every enhancement into the extension layer for users to assemble.

## Trust and the security model

The README states plainly: "Pi does not include a built-in permission system for restricting filesystem, process, network, or credential access. By default, it runs with the permissions of the user and process that launched it." No built-in permissions means full process authority. Allowlists, argument ranges, human confirmation, and audit, the usual minimum-privilege controls, are absent from the core.

SECURITY.md records the trust boundary: the local user account and Pi share a trust domain, and an attacker who can modify files under the user's home directory can generally influence Pi, so that prior write access is not treated as a vulnerability. Prompt injection is listed as out of scope because AGENTS.md, code comments, and web content can all inject; the document states that "this cannot be protected against".

Only one guardrail remains in the core, and it is an event rather than a policy. Project trust is a decision point: \`project-trust.ts\` emits \`{ type: "project_trust", cwd }\` before project resources load, only user-level, global, and CLI extensions participate in the decision, and a project's \`.pi/extensions\` is not loaded before the project is trusted. The security documentation stresses that trust is not a sandbox: it controls the loading of project resources without restricting which tools the model calls afterward. The default four tools are the only built-in minimum-privilege setting.

The author's argument is that reading data, executing code, and reaching the network cannot be constrained together inside a harness. If exfiltration cannot be prevented, a confirmation dialog adds only interruption cost, which he calls security theater. The boundary therefore moves outward into containers (Gondolin, plain Docker, and OpenShell), and human confirmation becomes an optional permission-gate example. The cost is real: without default guardrails, a new user running Pi in an untrusted repository faces the risk directly. Project trust defaults to \`"ask"\`, and container documentation carries the main security guidance.

## Supply-chain hardening

Runtime authority is granted in full, while every door through which a dependency enters is locked. For a local agent, the malicious dependency and the malicious repository are the two remaining routes for unauthorized code.

Direct dependencies are pinned to exact versions, and overrides force transitive versions. AGENTS.md requires direct external dependencies to stay pinned and treats npm dependency and lockfile changes as reviewed code. The published package ships an \`npm-shrinkwrap.json\`, generated by a dedicated script that maintains an explicit allowlist; every package with an install script must be registered with a written reason.

\`\`\`js
const allowedInstallScriptPackages = new Map([
    ["@google/genai@1.52.0", "preinstall is a no-op in the published package"],
    ["protobufjs@7.6.5", "postinstall only warns about protobufjs version scheme mismatches"],
]);
\`\`\`

Validation runs in both directions: a package with install scripts that is missing from the allowlist fails the build with a request to review and register it, and an entry whose package no longer exists fails with a request to remove it. Install scripts are a primary route for supply-chain attacks, so the allowlist records human review of every script in the build.

Several additional controls surround that check. Installation instructions use \`npm install --ignore-scripts\`; AGENTS.md forbids lifecycle scripts unless the user asks; CI installs with \`npm ci --ignore-scripts --no-audit --no-fund\`; a scheduled workflow runs daily on cron \`'37 7 * * *'\`, checks production dependencies with \`npm audit --omit=dev --audit-level=moderate\`, and verifies registry signatures with \`npm audit signatures --omit=dev\`; GitHub Actions are pinned by SHA; and a pre-commit hook blocks lockfile commits unless \`PI_ALLOW_LOCKFILE_CHANGE=1\` is set. The combination reflects one position: runtime authority is granted in full, while the dependency entry points are all guarded.

## Development discipline and examples as contract

AGENTS.md holds the rules shared by humans and agents, and two of them are sharpest. The first is "Do not preserve backward compatibility unless the user asks for it." Versioning follows, with minor releases allowed to contain breaking changes. The second limits TypeScript to erasable syntax in Node's strip-only mode: no parameter properties, \`enum\`, \`namespace\`/\`module\`, or \`import =\`. Type stripping therefore needs no compile-time emit, which preserves the possibility of a zero-build workflow.

Examples enforce the API contract. \`examples/extensions/\` holds 85 \`.ts\` files, including nine complex examples with their own directories, and \`tsconfig.examples.json\` includes \`examples/**/*.ts\` in compilation; AGENTS.md also places examples inside the root configuration check. All 85 examples are type-checked with tsgo, so an API change breaks the examples first. An immature feature stays in the examples layer until real use validates it; plan mode, sandbox, and subagent all followed that path.

The two rules balance each other. Dropping backward compatibility gives the core room to simplify, while type-checked examples ensure that each break is visible immediately.

## Boundaries and key points

The trade has boundaries that matter during deployment.

| Problem | Cause | Response |
|---|---|---|
| Treating the system prompt as a security boundary | Pi has no built-in permissions, and prompts cannot resist injection; SECURITY.md lists injection as out of scope | use an external boundary such as a container; run untrusted repositories in Docker or Gondolin first |
| Reading project trust as full authorization | trust only permits project resource loading, and the documentation says it "is not a sandbox" | dangerous operations still need a container or the permission-gate example |
| Reading supply-chain hardening as permission to add dependencies freely | the controls cover dependency sources and install scripts; extension code still has process authority | install only trusted extensions; route new dependencies with install scripts through the allowlist review |
| Extensions or skills breaking after a Pi upgrade | the project explicitly drops backward compatibility, and minor versions may break | maintain extensions as independent code, pin the Pi version, or follow the changelog |
| Assuming no built-in to-do list or plan mode means planning is unnecessary | planning remains; only the state carrier changed to files | maintain versioning and update discipline for PLAN.md and TODO.md |

Key points:

- Six refused features each have a replacement path, covering state management, protocol overhead, and observability.
- The trust model moves permission boundaries to processes, containers, and extension examples; the core retains only the \`project_trust\` event and four default tools.
- Supply-chain hardening covers exact pins, shrinkwrap and install-script allowlists, \`--ignore-scripts\`, daily audits, and lockfile gating.
- Dropping backward compatibility and restricting TypeScript to erasable syntax lower maintenance cost, while type-checked examples constrain interface changes.
- The arrangement suits users who can provide container isolation; without default guardrails, all security responsibility rests with the user.
`;export{e as default};