var e=`---
title: A self-evolution loop with deterministic triggers and least-privilege review
date: 2026-09-03
category: ai-basics
summary: Hermes drives its learning loop with counters, thresholds and state machines, leaving the LLM to decide only what to write while background review runs with a minimal toolset.
tags: [ai-agent, hermes-source]
keywords: [self-evolution, learning loop, nudge counters, background review, curator state machine, least privilege]
draft: false
---

The preceding chapters examined the loop, skills, memory and gateway separately. Combined, they form a closed learning loop: a session loads and updates skills, memory settles at the end of a turn, the user profile accumulates across sessions, and behaviour improves in the next prompt, which in turn makes skills more useful. Hermes is the implementation in this group that leads with self-evolution, yet every step of that evolution is started by deterministic triggers in host code. Counters, thresholds, state machines and budgets decide when to act, what to touch and what to spend; the LLM only decides what content to write.

## The four stages of the learning loop

The loop has four stages, each with a different carrier and trigger. Skill learning happens inside a session: \`skill_view\` loads a skill and \`skill_manage\` updates one, with tool-iteration counts as the trigger. Memory settles at turn end, driven by a memory nudge counted in user turns and a skill nudge decided at the turn boundary. The user profile lives in USER.md and shares the memory review chain. Behaviour improves only when the next turn or next session builds its system prompt and reloads the skills index and frozen snapshot from disk.

None of the four stages is started by the model. Counters increment after tool iterations, thresholds are checked at the turn boundary, and prompt injection waits for the next prompt assembly to read disk. The model decides which content is worth keeping and in what form. That split between host code and model is deliberate: deterministic code decides timing, location and scale, while the model decides content. A model cannot reliably remember that it should have written memory last turn, and handing the trigger to the model hands the token budget to chance.

## Two counters and their reset conditions

The skill nudge uses tool iterations as its clock. After each LLM call plus tool execution, \`_iters_since_skill\` increments, and at turn end the counter triggers \`_should_review_skills\` and resets once it reaches \`_skill_nudge_interval\`, which defaults to 10. A gate runs before counting: when \`skill_manage\` is absent from the toolset the counter does not move, so a review fork without the write tool cannot wind itself up. When the model actually writes a skill through \`skill_manage\`, the counter resets in the tool execution layer, so a freshly written skill does not immediately trigger another review.

The memory nudge uses user turns as its clock. At turn start \`_turns_since_memory\` increments, and reaching \`_memory_nudge_interval\`, also 10 by default, sets \`_should_review_memory\`. Session restore fills the counter from the historical user-turn count, and any successful memory write resets it. The two clocks are deliberately offset: a chatty turn moves mostly the memory counter, while a tool-heavy turn moves mostly the skill counter. The two review forks therefore rarely start in the same turn, which limits the cost and the attribution difficulty of one background job changing two kinds of assets at once.

The user profile has no separate code path. The memory review prompt ranks user-side information first, asking whether the user revealed an identity, preferences or details worth remembering, and the model chooses a target through the memory tool to write into MEMORY.md or USER.md. The two files share one review chain.

## Keeping the review fork minimal

Background review requires four conditions at once: a final response exists, the turn was not interrupted, the skip flag is unset, and at least one review flag is true. When they hold, \`_spawn_background_review()\` receives \`messages_snapshot=list(messages)\` along with the memory and skill review flags. The thread selects the memory, skill or combined prompt from those flags, and \`/refine\` can append a user instruction. The snapshot is cloned structurally so in-place sanitizers in the fork cannot alter the live transcript.

The fork's toolset is deliberately narrow: skills only, memory fronted on demand, no terminal, and file reads restricted to a whitelist. Its entire job is to issue memory and skill_manage calls. Recursion is blocked in code: the review agent's \`_memory_nudge_interval\` and \`_skill_nudge_interval\` are both set to 0, and the comment states that the curator must never spawn its own review. A further identity marker, \`_memory_write_origin = "background_review"\`, lets the write tool's read-before-write protection distinguish a review fork from the main session.

These restrictions exist because the distance between background reflection and background autonomy is small. The fork inherits the very transcript being distilled; if it also had a terminal and broad file access, malicious content in that transcript could make it edit files or reach the network. Recursion defences stop nudges, not tool calls, so least privilege is what allows the loop to remain enabled.

## Curator transitions and LLM consolidation

Long-term skill evolution runs through \`hermes curator run\` in four steps: deterministic state transitions with no LLM call; an LLM review forked only when consolidate is enabled and agent-created skills exist; a write to \`.curator_state\`; and an on_summary callback.

The first track, \`apply_automatic_transitions()\`, moves skills between active, stale and archived using the last real activity recorded in \`.usage.json\`. It manages only skills whose \`created_by\` is agent, while bundled and user-owned skills have separate protection. The second track is gated by \`consolidate\`, off by default and enabled only through \`hermes curator run --consolidate\`; its review agent uses \`max_iterations\` of 9999 for the merge review.

Merging has two layers of constraints. The turn-end skill review prompt sets a preference order: patch loaded, curator-managed skills, patch an existing umbrella, add support files under references, and only then create a class-level umbrella. The curator's merge round executes one of three forms: fold into an existing umbrella, create a class-level umbrella, or demote to support files under references, templates or scripts. Hard rules forbid modifying bundled, hub and external skills, treat archive as the most destructive action, skip pinned and cron-only skills, and reject PR numbers, error strings or one-off task names as new skill names.

Default-off is deliberate. Deterministic pruning consumes no model tokens, while LLM merging is an optional enhancement; the system first avoids growing on its own without intervention, and only then considers becoming smarter.

## Cost gates and comparative position

Even a trimmed background review is a complete agent turn, and the code comments put the cost at roughly 30,000 tokens per event. A cron session has nobody in the loop to use the result immediately, so the job builds its AIAgent with \`skip_background_review=True\` while keeping \`skip_memory=False\`. That pair separates two kinds of cost: persistence the user asked for continues, while the agent's spontaneous reflection fork is off when unattended. A 600-second inactivity timeout also bounds non-interactive runs.

Behavioural improvement extends beyond a single turn. After each turn the gateway runs \`_run_post_turn_hooks()\`, which handles \`/goal\` continuation and \`/loop\` cycle completion so a long-running objective can string several turns into sustained improvement.

Compared with the other implementations, the difference lies mainly in where memory and evolution live. Claude Code shares the skill standard but relies on externally supplied files for evolution and has no background self-review. OpenAI Codex keeps memory mainly in a project's AGENTS.md rather than in the agent itself. OpenCode bootstraps through AGENTS.md, so memory follows the project rather than the profile. Pi Coding Agent leaves evolution to the extension ecosystem, and GitHub Copilot's unattended orchestration uses pull requests as checkpoints. Hermes treats skills and memory as profile-level runtime assets governed by deterministic triggers; the assets survive a change of project, and unattended cost has an explicit ceiling.

The engineering essence of self-evolution is to constrain LLM reflection with deterministic mechanisms: code decides timing, frequency and budget, and the model supplies content. Reusable mechanisms include memory character budgets and frozen snapshots, the skill review preference order and class-level umbrella rule, the review fork's minimal toolset and identity marker, nudge intervals reset to zero, and threat scanning at the memory entrance. The failure mode to avoid is handing trigger timing to the model or giving a background fork full tool access.

## Key points

- The learning loop has four stages—skill use, memory settlement, profile deepening and behaviour improvement—and host code decides both their triggers and their effective time.
- The skill nudge counts tool iterations while the memory nudge counts user turns; offsetting them spreads review load, and USER.md and MEMORY.md share one review chain.
- Background review starts after the response is delivered, using a structurally cloned snapshot, a minimal toolset, an identity marker and zeroed nudge intervals to prevent recursion and privilege escalation.
- Curator runs only deterministic transitions by default and enables LLM consolidation explicitly; cron keeps memory access but disables background review to bound unattended cost.
`;export{e as default};