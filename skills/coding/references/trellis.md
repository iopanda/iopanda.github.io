# Trellis — project management for coding work

Reference for the `coding` skill. Trellis (mindfold-ai/Trellis) is an
engineering framework for AI coding: it persists specs, tasks, and
memory into the repo under `.trellis/`, so any coding agent — Claude
Code, Cursor, Codex, OpenCode, and others — works to the same
standards across sessions instead of starting from chat history.

- Source: https://github.com/mindfold-ai/Trellis
- Docs: https://docs.trytrellis.app
- License: AGPL-3.0

## Detect

- Repo initialized: a `.trellis/` directory exists at the repo root.
- CLI installed: `trellis --version` succeeds.
- Prerequisites: Node.js >= 18, Python >= 3.9.

Check both before substantial work. Report what you found in one line;
do not silently assume.

## If not installed: guide the user

Explain briefly why: specs, tasks, and memory persist in the repo and
survive across sessions and tools; without it, every session
re-derives context and decisions evaporate. Then offer to install,
and get the user's go-ahead before installing a global package or
initializing their repo.

```bash
# 1. Install Trellis
npm install -g @mindfoldhq/trellis@latest

# 2. Initialize in the repo. your-name is the user's identifier and
#    creates a personal workspace at .trellis/workspace/your-name/
trellis init -u your-name

# Or initialize only the platforms actually used:
trellis init --cursor --opencode --codex -u your-name
```

Platform flags exist for the tools the user actually uses (for
example `--cursor`, `--opencode`, `--codex`, `--gemini`, `--kiro`,
`--qoder`, `--codebuddy`); check `trellis init --help` or the docs
for the current list rather than guessing flags.

After init, show the user what was created (`.trellis/` contents, any
platform entry files) and commit it only with their agreement —
`.trellis/` is meant to be git-tracked.

If the user declines: proceed without Trellis, note the decision
where project notes live, and do not nag. Revisit only if the project
grows into multi-session work and the pain is visible.

## Working through Trellis

- **Read before planning.** Load the specs and task context in
  `.trellis/` first. Specs are the project's engineering standards;
  tasks carry scope, status, and history. If chat instructions
  conflict with a spec, surface the conflict instead of silently
  picking one.
- **Plan as tasks.** Break work into Trellis tasks with clear scope
  and verification steps, following its workflow phases. One task,
  one verifiable outcome.
- **Update as you go.** Task status, decisions, and memory go into
  `.trellis/` during the work, not reconstructed at the end. A
  session that crashes should leave the next session able to resume.
- **Specs evolve.** When a convention or pitfall is learned, update
  the spec in the same session. Specs that lag reality are worse
  than no specs.
- **Keep chat for decisions.** The repo holds state; the conversation
  holds choices. Report back with what changed and what you verified,
  pointing at the task/spec files for detail.

## Judgment calls

- A quick one-file fix does not need Trellis ceremony. Use it when
  work spans sessions, tools, or people — which is most real work.
- Do not fight the framework: if Trellis's workflow and this skill
  disagree on process detail, follow Trellis inside the repo and
  this skill for judgment (scope, evidence, reporting).
- Never commit secrets into `.trellis/` or anywhere else; specs and
  memory are documentation, not a credential store.
