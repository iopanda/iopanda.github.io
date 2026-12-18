var e=`---
title: Cross-implementation comparison and design trade-offs for Codex
date: 2026-09-03
category: ai-basics
summary: Compares Codex with five coding-agent implementations across eight dimensions, then distills six reusable designs and four pitfalls, each with source or issue evidence.
tags: [ai-agent, codex-source]
keywords: [eight-dimension framework, design signature, sandbox policy, policy-platform split, denial detection]
draft: false
---

Source-level analyses of Codex often stop at repository structure, the main loop, the sandbox, and configuration. At that level, every implementation choice looks like a self-contained engineering decision. Placing the same questions against other coding-agent implementations reveals which solutions are general, which reflect constraints specific to Codex, and which failure modes are likely to recur elsewhere. The analysis below uses the eight-dimension framework from 3.10.2.9 to compare Codex with Claude Code, Hermes Agent, OpenCode, Pi Coding Agent, and GitHub Copilot, then extracts reusable designs and pitfalls, each tied to a source location or issue number.

The comparison is constrained by evidence granularity. Every claim about Codex is tied to a file and line number; claims about the other implementations rely only on facts verified in their READMEs. Cross-implementation differences therefore describe design placement, not source-level superiority.

## The eight-dimension framework and design signatures

Section 3.10.2.9 defines one set of questions for six analysis subjects: source structure and entry point, loop, context, tools, memory, protocol and extension, evaluation and quality, and safety. The eight dimensions are not a taxonomy for its own sake; each implementation must answer all eight. A design signature is the preference an implementation repeatedly expresses across those questions. Codex invests most heavily in source structure, tools, protocol, and safety, and is restrained on memory: it has no standalone long-term memory subsystem, relying instead on layered AGENTS.md files and session history.

Source analysis answers how something is implemented; comparison answers why that implementation was chosen. Only when Codex's answers sit beside five alternatives do the benefits and costs of each choice become visible.

Table 1 summarizes the main design signatures and their source evidence.

| Design signature | Approach | Source evidence |
| --- | --- | --- |
| Rust core and single-binary entry | One main binary carries the CLI, TUI, and exec entry points | \`cli/src/main.rs:1043\`, \`exec/src/lib.rs:246\` |
| Deep binding to the Responses API | wire_api retains only responses; credentials split between ChatGPT login and API key | \`model-provider-info/src/lib.rs:57/87\`, \`:292-310\` |
| Sandbox with a policy-platform split | Intent enum at the policy layer; platform backends translate to Seatbelt, bwrap+seccomp, or restricted tokens | \`protocol.rs:1066-1118\`, \`seatbelt.rs:844\` |
| Layered AGENTS.md concatenation | Collect root to cwd, separated by \`--- project-doc ---\` | \`agents_md.rs:39-46\`, \`:352-378\` |
| Approval model evolution | approval_policy moves to AskForApproval; retired values fail hard | \`protocol.rs:966-1024\`, \`core/src/config/mod.rs:3635-3640\` |

## Positions of five implementations

The table below lists the other five implementations and how they differ from Codex. All information comes from their own READMEs, and verification stops at that granularity.

| Implementation | Position | Key difference from Codex |
| --- | --- | --- |
| Claude Code | Closed-source CLI core with an MIT SDK shell; the SDK exposes the loop as message frames | The core is unreadable; open surfaces are permissionMode, four settings scopes (user, project, local, managed), hooks as event gates, and the SKILL.md standard. Its release strategy is the opposite of Codex's full open source. |
| Hermes Agent | MIT-licensed Python full stack built around self-evolution; skills, memory, and user profiles are mutable runtime assets | Memory and skills are first-class concerns, including FTS5 session search, Honcho user modeling, and cron. Its approach is the opposite pole from Codex's AGENTS.md route. |
| OpenCode | MIT TypeScript monorepo with a client/server split, built-in LSP, and AGENTS.md bootstrapping | Single-language TypeScript stack; LSP supplies symbols and diagnostics where Codex relies on grep-style exploration. Its build and plan modes reuse the same loop with a changed permission context. |
| Pi Coding Agent | Minimal TypeScript implementation with four default tools; capabilities are deliberately externalized as extensions | No built-in MCP, subagents, plan mode, or permission prompts. Codex keeps safety in the core; Pi delegates it to containers and supply-chain hardening. |
| GitHub Copilot | Platform agent family with a closed server-side harness and an asynchronous issue-to-draft-PR workflow | The loop runs on a cloud platform, and the PR serves as both checkpoint and human gate. Codex is a local single-process agent whose guardrails live in the operating-system sandbox and approval flow. |

The differences describe layering and placement rather than a ranking. For approvals, Claude Code uses permissionMode and hooks as event gates, Codex inserts the check into the tool dispatch chain, and GitHub Copilot relies on the PR/CI platform gate. The objective is similar; the engineering location differs.

## Six reusable designs

The six designs below have clear locations in the Codex source and do not depend on its specific business logic, so they can serve as structural references for other coding agents.

**Sandbox architecture that separates policy from platform.** The intent layer declares sandbox semantics, and platform backends translate them. The policy enum is defined at \`protocol/src/protocol.rs:1066-1118\`:

\`\`\`rust
// protocol/src/protocol.rs:1066-1118 (excerpt)
pub enum SandboxPolicy {
    #[serde(rename = "danger-full-access")]
    DangerFullAccess,
    #[serde(rename = "read-only")]
    ReadOnly { network_access: bool },
    #[serde(rename = "workspace-write")]
    WorkspaceWrite { writable_roots: Vec<AbsolutePathBuf>, network_access: bool },
}
\`\`\`

The platform side translates the enum in \`create_seatbelt_command_args\` at \`seatbelt.rs:844\` and in the Linux entry point at \`linux_run_main.rs:159\`. A new platform needs one translator, and policy semantics do not vary by platform.

**Layered AGENTS.md concatenation.** Filenames and separators are centralized as constants. Collection runs from the repository root to the current working directory, each level contributes only its first matching file, and the result is truncated by a size budget (\`agents_md.rs:66-90\`). The constants are:

\`\`\`rust
// core/src/agents_md.rs:40-46
pub const DEFAULT_AGENTS_MD_FILENAME: &str = "AGENTS.md";
pub const LOCAL_AGENTS_MD_FILENAME: &str = "AGENTS.override.md";
const AGENTS_MD_SEPARATOR: &str = "\\n\\n--- project-doc ---\\n\\n";
\`\`\`

Centralizing the rules prevents context growth from becoming unpredictable as directory depth increases.

**Approval insertion point on the tool dispatch chain.** PreToolUse hooks intercept mid-dispatch, and Blocked returns as \`RespondToModel\` (\`registry.rs:567-591\`); PostToolUse rechecks results before they return (\`registry.rs:684-731\`). Making approval a pluggable gate on the dispatch chain means new tools inherit the check automatically, instead of relying on every handler to add its own guard.

**The deny-read invariant against unsandboxed execution.** When the policy contains denied-read paths, unsandboxed escalation is prohibited; if relaxation is required, execution falls back to the default sandbox rather than running bare (\`sandboxing.rs:275-295\`). The deny set is a hard boundary no escalation path may cross.

**Carveouts for protected directories and escape prevention.** Protected metadata such as \`.git\` and \`.codex\` (\`permissions.rs:27-29\`) is excluded with \`(require-not (literal/subpath ...))\`, which also blocks the first creation of \`.codex\` (\`seatbelt.rs:555-563\`). Rename and unlink operations on an ancestor of a protected directory receive a separate deny (\`seatbelt.rs:871-889\`, \`:1008-1017\`). Protecting a path therefore also requires protecting its ancestors from being renamed or removed.

**Hard errors for retired values.** Approval configuration evolved from \`approval_policy\` to \`AskForApproval\` (\`protocol.rs:966-1024\`, default OnRequest). An explicit \`untrusted\` value now fails (\`core/src/config/mod.rs:3635-3640\`), and conflicts between yolo and other flags are rejected by clap (\`tui/src/cli.rs:139-144\`). Silent compatibility would let an old configuration acquire new semantics; failing fast exposes the problem during migration.

## Four pitfalls to avoid

Each of the four issues below has a record in the Codex source or issue tracker. Porting its structure requires checking whether the same condition exists in the target project.

**macOS network permissions.** [Issue #10390](https://github.com/openai/codex/issues/10390) documents a Seatbelt bug in workspace-write mode: the sandbox unconditionally set \`CODEX_SANDBOX_NETWORK_DISABLED\`, so \`network_access = true\` did not take effect and all outbound connections from the sandbox failed. The confirmed workaround at the time was to bypass Seatbelt. A configuration value is not evidence that the runtime honors it; network policy must be tested under the target sandbox mode. The Seatbelt implementation uses explicit and minimal rules for network and UNIX sockets (\`seatbelt.rs:77-110\`).

**Landlock degradation in containers.** The in-thread Landlock path on Linux (\`landlock.rs:137-163\`) has been superseded by the two-layer bubblewrap design and serves as a fallback. Sandbox strength drops in containers that lack capabilities such as user namespaces (\`linux_run_main.rs:159\`). A single platform mechanism should not be treated as the primary design. The reusable combination is bubblewrap outside for mount and namespace views, seccomp inside for filtering system calls according to network policy, with explicit warnings on degraded paths.

**Heuristic denial detection.** Detection matches keywords in stderr and stdout, so an ordinary command whose output contains \`permission denied\` is misclassified as a sandbox denial and triggers an unnecessary escalation that interrupts the user (\`denial.rs:50-58\`):

\`\`\`rust
// sandboxing/src/denial.rs:50-58
const SANDBOX_DENIED_KEYWORDS: [&str; 7] = [
    "operation not permitted",
    "permission denied",
    "read-only file system",
    "seccomp",
    "sandbox",
    "landlock",
    "failed to write file",
];
\`\`\`

Keyword matching is only a hint; the \`sandbox_denied\` flag reported by the executor is the authoritative evidence (\`denial.rs:45-72\`).

**Oversized tool tables.** The tool definitions sent on each request come from \`model_visible_specs()\` (\`turn.rs:1389-1406\`). When MCP tools are exposed in full, their JSON consumes a large share of the context window. Exposure needs to be controlled: deferred tools are condensed into a few entry points such as \`list_tool\` before being sent (\`spec_plan.rs:352\`).

## Scope and conclusions

These conclusions are tied to Codex's main-branch snapshot from September 2026; line numbers should be re-located by symbol before citation. The two sides of the comparison table differ in granularity: Codex at source level, other implementations at README level. SandboxPolicy actually has four variants, DangerFullAccess, ReadOnly, WorkspaceWrite, and ExternalSandbox, so “three states” refers to the three local sandbox semantics; ExternalSandbox marks a process already running inside an external sandbox. No cross-implementation benchmark was run, and design intent is not a measured result.

What transfers is structure, not code. The sandbox policy split, approval insertion point, deny-read invariant, and carveout rules are all about layering and invariants; copying the sandbox-exec policy wholesale also copies platform issues such as #10390. Codex's restraint on memory also depends on the setting. For a local CLI, project documents plus session history are sufficient, and a separate long-term memory system adds complexity. A product intended to learn across sessions has a different requirement and can study Hermes Agent's treatment of memory and skills as runtime assets. The source references correspond to the [openai/codex](https://github.com/openai/codex) repository.
`;export{e as default};