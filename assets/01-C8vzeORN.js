var e=`---
title: Long-horizon agent reliability: a 2026 H2 paper survey on harness, context, and error compounding
date: 2026-12-09
category: ai-basics
summary: A survey of second-half 2026 agent papers on harness variables, context governance, and error compounding in long-horizon tasks, with an engineering checklist.
tags: [ai, agent, long-horizon, harness]
keywords: [agent harness, context engineering, long-horizon tasks, error compounding, verification gates, agentic RL]
draft: false
---

Hold model weights fixed and replace only the coding agent scaffold, then measure 50 SWE-bench Verified tasks across 35 harness releases: the score does not stay flat, and it drifts with the harness version. The same weights expose different agent behavior under different harnesses. In the second half of 2026 this moved from an implementation detail to a first-class variable. This section surveys arXiv work around four questions: what agent research is solving, which papers have reusable value, how Meta Muse's design maps onto published work, and whether long-horizon tasks have a theoretical basis.

## Scope, source, and selection criteria

The data source is the arXiv API, matching abstract text and filtering by submission date over 1 July to 9 December 2026. Semantic Scholar returned 429 without an API key, so citation counts were not collected. Value is judged by four criteria: a reusable analytical frame, experiments that control variables, later use as a baseline, and a change in engineering practice. All entries are preprints and unreviewed unless a venue is noted.

The scale signal supports the question. In the second half of 2026, \`abs:"agent" AND abs:"long-horizon"\` matched 2,439 papers, \`abs:"agent harness" OR "agent engineering" OR "context engineering"\` matched 781, and 1 November to 9 December alone produced 4,971 hits for \`abs:"agent"\`. The research center moved from whether a model can perform a task to how a system organizes the model.

## Harness as an independent variable

Harness once meant scaffolding; it is now measured as an object of study. Survey 2606.20683 defines an agent as a base model plus an execution harness, splits the harness into six runtime duties — observation, context, control, action, state, verification — and names four generations: prompt engineering, workflow, context engineering, then harness engineering with agent-native training. Paper 2606.10106 asks what qualifies as a harness, supplies inclusion and exclusion tests, and checks Claude Code, Codex CLI, Aider, Cline, OpenHands, and SWE-agent one by one.

| Paper | Work | Finding |
|---|---|---|
| 2607.03691 | Fixed model, harness-only swap, 35 releases × 50 tasks | Scores drift with harness version; open-source harness release rate exceeds two per day |
| 2606.13643 RAH | Parent agent generates scripts and spawns child harnesses in parallel | With GPT-5 fixed, Codex rises from 71.75% to 81.36% |
| 2608.25593 JIT-Agent | Harness treated as four machine-generated modules | DeepSeek-V4-Flash gains 9.1 on DeepSearchQA and passes GPT-5.6 |
| 2607.13683 HarnessBank | Gated screening of generated harnesses | +5.1% to +15.4% across seven benchmarks; no universally best harness |

This line of work addresses three problems: irreproducibility, incomparability, and failure to transfer. All three threaten experimental validity, because a measured gap may come from the scaffold rather than the model. Evaluation is shifting accordingly: CamAct builds a personal-photo agent benchmark, TradeCraft replaces black-box returns with CREDO process scoring, web-agent safety work argues that safety is jointly determined by harness and model, and 2610.32045 finds that adding a harness raises adaptive attack success while base-model safety does not transfer.

## Context and memory as bandwidth

Context engineering rests on five criteria — relevance, sufficiency, isolation, economy, provenance (2603.09619) — and on a layered frame running from prompt engineering through context engineering to intent and specification engineering. Its central claim is that whoever controls context controls behavior.

On memory, 2610.35089 divides the lifecycle into construction, maintenance, retrieval, integration, forgetting, governance, and evaluation, and states that forgetting is a feature rather than a defect. Paper 2609.34649 locates the bottleneck in the context management policy itself rather than skill-library size, and argues that the policy should be learned and evolved. For compression, ASTC (2610.41291) operates in the model's native soft-token space and cuts end-to-end attention pairs by up to 59.84%, whereas an external trained compressor costs 12.3 to 194.9 times the compute. History in a long trajectory is both asset and noise: HIPIF (2606.10507) folds completed subgoals away, and StackPlanner (2601.05890) pairs a centralized hierarchy with task-experience memory. Both target context bloat and error accumulation.

## Error compounding in long-horizon tasks

With per-step accuracy $p$ and no external correction, the probability that $n$ steps are all correct is

$$
P_{\\text{all correct}} = p^{n}
$$

At $p=0.95$ and $n=50$, the result is 7.7%. Most long-horizon phenomena follow from this expression: errors cascade, they masquerade as fluent output, and attackers exploit them. SWE-Milestone (2603.13428, ICML 2026) uses DeepCommit to rebuild a milestone DAG from commit logs; across 12 frontier models and 4 frameworks it measures above 80% on isolated tasks and 38.03% in continuous evolution. AgentLAB (2602.16901) places intent hijacking, tool chaining, task injection, objective drifting, and memory poisoning across 28 environments and 644 cases, and single-turn defenses fail across the board.

Errors are not independent, either. TCOD (2604.24005) names trajectory-level KL instability, rooted in error compounding between turns; World Model Science (2609.17419) observes self-organized criticality, weak chaos, and metastable beliefs. Once task pressure crosses a threshold, collapse probability climbs sharply, the system lingers in a wrong state, and locally correct actions keep running. The $p^n$ expression is therefore a lower bound, not a forecast.

The theoretical basis is assembled from four traditions without a unified account. Hierarchical reinforcement learning supplies temporal abstraction: the options framework lets one decision span several primitive actions, with Matryoshka (2607.25090) keeping compact state in an orchestrator and RAH (2606.13643) treating a script that runs subtasks in parallel as one action. Limited working memory explains why context is bandwidth rather than storage. Closed-loop control explains why verification costs less than generation. Test-time compute trades sampling for reliability, but its difficulty is that writing the verifier is harder than writing the generator. The working inference is that the ceiling on a long task is whether the work can be cut into units that are each accepted independently.

## Training signals, evaluation, and the Muse mapping

On the training side, BEACON (2605.06078) segments trajectories at milestones, applies segment-local reward shaping with dual-scale advantages, and reaches 92.9% on ALFWorld against 53.5% for GRPO. ToolVerse (2607.15660) builds environments from roughly 400 real MCP servers and about 4,500 tools, generating long-horizon tasks from a tool dependency graph. OSCP (2612.13675) adds ordered state-change prediction as an auxiliary task and reports 84.6% on ALFWorld and 73.9% on WebShop with no inference overhead.

As of 2026-12-09, Meta has published no arXiv paper for Muse; the public material is product and technical blogs plus the Muse Spark 1.2 methodology page, so the table below maps design points to papers. Muse is a personal AI agent scheduled to enter Spain in December 2026; Muse Code is a terminal coding agent in beta, powered by Muse Spark 1.2.

| Muse design | Problem addressed | Closest papers |
|---|---|---|
| Simple main loop plus a persistent asynchronous background agent | Re-collecting context is costly; long tasks need memory continuity | RAH spawning child harnesses recursively; Matryoshka holding long-horizon state in an orchestrator |
| Append-only local event log as single source of truth | Crash recovery, audit, replay | Event sourcing; explicit state management in 2609.34649; ShadowMem adding pre-execution risk assessment |
| Built-in /plan, /grill, /goal with approval | Direction drift and unexecutable plans | AgentLAB listing objective drifting; HORIZON reporting planning-stage failures as the largest share |
| Fanout: one sub-agent per task, each with its own git worktree | Parallel write conflicts and context isolation | ToolVerse environment isolation; multi-agent roadmap; gains depend on genuine isolation |
| Co-training model and harness | Each side caps the other | 2607.03691 establishing harness as a first-class variable; JIT-Agent making harness generation learnable |

The official example is GPU kernel optimization reaching more than 1,000 tool calls over up to 24 hours. That scale indicates a goal of a managed work process rather than a single conversation, which explains why the event log and background agent sit in the architecture rather than as optional add-ons.

## An engineering checklist

- Rule out the harness confound: fix model and task set before reporting a number, or the score lacks comparability.
- Cut work into units that are each accepted independently, with an explicit definition of done.
- Externalize state: event logs, files, and databases are the source of truth; context is only a view of it.
- Add a verification gate every $k$ steps: tests, type checks, retrieval checks, or a second review.
- Allow abstention: calibrate uncertainty and stop below the threshold rather than inventing a completion.
- Do not default to multi-agent: in 2607.26922, five agents on a local 7B model drag GSM8K from 75% to 45% through error accumulation, while two self-corrections reach 86.2% with 7.4 times fewer tokens.
- Evaluate on continuous tasks: isolated-task scores systematically overestimate ability, because the real distribution is a repository that keeps evolving.

None of these items concerns model capability; all concern how a system organizes the model.
`;export{e as default};