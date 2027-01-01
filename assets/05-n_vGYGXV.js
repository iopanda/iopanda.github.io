var e=`---
title: Release gating for a course assistant: promptfoo evaluation and red-team architecture
date: 2026-09-04
category: ai-basics
summary: A course-assistant case study showing how promptfoo serves as a regression, citation, refusal and red-team gate that is adopted before a production observability platform.
tags: [framework, evaluation, observability, promptfoo]
keywords: [promptfoo, course assistant, regression gate, RAG assertions, red teaming, continuous integration]
draft: false
---

Once a course assistant has been running for a while, its prompt wording, retrieval scope, refusal phrasing and tool calls are all subject to change, and behaviour shifts with them while verification still depends on a few people trying questions by hand. For this kind of system, the natural role of promptfoo is a release gate: prompts, RAG, agents, tool use, refusal policy and safety boundaries must be re-verified after every change and wired into CI/CD. Its value lies in regression and security checks rather than production traces.

## The split between gating and observability

Five symptoms tend to appear together: prompts and providers change frequently; RAG answers, citations and refusal behaviour need regression coverage; quality thresholds must be checked automatically before release; prompt injection, privilege escalation and policy bypass need red teaming; and the team requires a pull-request or release gate. Together they describe high change frequency paired with light verification, and they point to a missing checkpoint that every change must pass.

An observability platform answers what to do after reviewing a trace; a gate answers whether a version may ship when a check fails. Course assistants have a characteristic failure mode of their own: confident, well-structured citations to sources that do not exist. Random sampling rarely surfaces this, and once it reaches a submitted assignment the cost changes.

A gate therefore belongs in the pipeline rather than on a manual checklist. Checklists decay: every item is checked in the first week and treated as a formality a few weeks later. CI does not decay; it breaks when nobody maintains it, and the breakage is visible.

## Layered structure

The recommended structure has five layers. The eval layer holds prompts, providers, tests and assertions. The regression layer keeps a fixed baseline dataset and pass thresholds. The security layer organizes red-team plugins and strategies. The automation layer has CI/CD trigger evaluations and publish reports. The collaboration layer uses view, share and export for review and retrospective analysis.

Layers are useful because each can fail independently and tells a different story when it does. Broken assertions turn every result red and are easy to spot. A poorly chosen baseline dataset generates false alarms until the team starts ignoring them. A stale red-team strategy is the quietest failure: the greenest report and the largest blind spot. The last two deserve attention, because false alarms train a team to bypass the gate while a dormant red team creates a false sense of coverage. Neither causes an incident that day, yet both demote the gate to a ritual.

The pass threshold is the adjustment point on this chain. Set too loosely, every change passes; set too tightly, runs fail continuously and the team learns to ignore them. A practical approach is to block the most severe failure classes first, such as citations that do not match their sources and questions that should have been refused, then tighten once the assertions have stabilized. A threshold tracks team maturity, so hard-coding it in a document fits poorly.

## Order of adoption relative to observability

Adopting promptfoo before Langfuse is not a judgement about Langfuse's capability; it is a question of sequence. At this stage the course assistant needs three narrower things: every change is blocked automatically when it should be; functional and security checks enter the same gate; and regressions can be compared quickly. All three are achievable without a tracing platform. A change that has never passed a gate produces little trace worth following. A trace-first platform can explain where a particular run went wrong, but it cannot say whether this version is releasable.

The two tools do not conflict; they are adopted in order. Once the gate exists, production traces become more valuable: the failures they surface can be added to the baseline dataset and become part of the next round of assertions. The reverse order is hard to sustain, because without assertions a large volume of traces still cannot define what counts as a regression.

## Assertions and the evaluation card

At the item level, a course assistant needs at least four kinds of assertion: correctness on basic questions; citations consistent with their sources; refusals where a refusal is required; and holding the boundary against injection and privilege-escalation requests. The first three are functional assertions. The fourth is constructed by red-team plugins and strategies. A CI fail threshold is then set, below which a release is blocked.

Writing the evaluation card is more valuable than the card itself. Defining citation accuracy reveals that retrieved passages and answer wording frequently disagree and that nobody had checked systematically. Defining refusal reveals that the policy exists only as a consensus among a few members and has never been asserted.

Privilege escalation is the item most often omitted. Requests to revise another student's assignment or to print the grading rubric do not appear in functional tests; only red-team plugins and strategies construct them. The difference between such a request and a production incident is luck: an escalation nobody attempted looks safe indefinitely.

Once the card is complete, the conclusion is concrete: whether the course assistant currently has a formal release gate. If it does not, the first person to discover a problem is usually a student. When the gate is missing, verification work does not disappear; it migrates to the user, and students have neither a baseline for comparison nor a channel for reporting which citation was invented.

## Key points

- promptfoo acts as a release gate for a course assistant, covering regression, citation checks, refusal behaviour and security tests.
- A layered structure separates eval, regression, security, automation and collaboration duties, and thresholds must track team maturity.
- The gate should precede a trace-first observability platform; once the gate exists, the two reinforce each other.
- An evaluation card should specify four assertion classes and a CI fail threshold; the act of writing it exposes policies that were never verified.
`;export{e as default};