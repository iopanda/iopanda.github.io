var e=`---
title: Quality loops for course teaching assistant agents: a layered Langfuse architecture
date: 2026-09-04
category: ai-basics
summary: Once a course teaching assistant agent reaches real users, traces, scores, datasets and feedback must form one quality loop before improvement can be demonstrated.
tags: [framework, evaluation, observability, langfuse]
keywords: [course teaching assistant, quality loop, trace tracking, dataset feedback, prompt versioning]
draft: false
---

The quality of a course teaching assistant agent cannot be reduced to the quality of any single answer. Once students and instructors become regular users and retrieval and tool calls start to affect outcomes, the system behaves as a real product, and the focus shifts from why one answer failed to whether that class of failure will recur. The second question cannot be settled by isolated debugging. It depends on a quality loop that keeps running.

Langfuse matters in such a system for more than an extra logging layer. It links traces, retrieval, tool calls, scores, human feedback, prompt versions and test sets to the same set of objects. This section examines the conditions under which that loop can exist, the responsibilities of each layer, the path a failed sample follows, and the division of labour between a platform and a test framework.

## Conditions for a working quality loop

Five signals indicate that a system can benefit from an observability platform. Real students or instructors use it, rather than developers testing each other. Retrieval, tool calls and prompt versions change outcomes. Human feedback and automatic scoring must operate in parallel, because cases an instructor judges wrong are often invisible to fixed rules. More than one person participates in debugging, so problems no longer live in a local notebook. Failed production answers need to become reusable evaluation assets.

When all five hold, the team faces a persistent class of problems. Maintaining the loop also has a persistent cost: samples must be curated, scores interpreted and versions managed. Before real traffic exists, that investment rarely pays back. A system still confined to single-person, low-frequency, offline validation gains only maintenance overhead from a platform.

## Layered structure and responsibilities

The observation system for a course teaching assistant can be divided into six layers, each with a distinct responsibility.

| Layer | What it records | Role in the loop |
|---|---|---|
| trace | questions, retrieval, tool calls, conversation logic | raw material for every later judgement |
| score | correctness, groundedness, policy adherence and similar signals | quality signals attached to traces |
| dataset | failure cases and key benchmarks | turns production problems into re-runnable samples |
| prompt | prompt versions and changes | provides a comparable baseline for iteration |
| feedback | human input from students and assistants | the most expensive and most realistic signal |
| platform | associations across layers | carried by Langfuse |

The six layers are not peers. Trace is the entrance and dataset is the exit; the layers in between determine how many steps separate a failed answer from a re-runnable case. Fewer steps mean a faster loop. When the number of steps requires a dedicated maintainer, the loop has effectively stopped.

## The path of a failed sample

Consider a concrete case. A student asks whether the chapter three assignment is due this Friday, and the assistant returns last week's date. The trace records which passages were retrieved, which tool was called and which prompt version was in use. The score layer marks groundedness low because the answer contradicts the retrieved material. That trace, together with the question and context, enters the dataset under a deadline-question category. After retrieval logic or the prompt is revised, the batch is re-run, and the fix is accepted only when the score recovers.

Every stage on this path has a corresponding platform capability. What is missing is the agreement that connects them: the selection criteria for samples, the definition of each score dimension, the trigger for a re-run, and the owner of those actions.

## Platform and test framework in sequence

In this setting, a test framework such as promptfoo has a clear value, and it is more direct than most tools on offline regression and release gating. The system is limited by a different set of prerequisites: whether production traces are visible; whether a bad answer came from a retrieval miss, a bad tool argument or the model itself; whether student feedback can become a structured signal; and whether prompts, datasets and scores can share one surface.

Those questions point to a platform rather than a test framework. Establishing the observation surface and feedback return first, then adding a CI gate, is the more natural order. The reverse order produces a familiar situation: a well-built test suite runs green while diverging from the real production distribution.

## Signs that the loop is running

One concrete question tests whether the loop actually turns: if the team had to explain to the department that the current version is better than the last, what evidence would it show? Samples, scores and a controlled comparison establish the loop. A handful of selected conversation screenshots leave the system at the demonstration stage.

Evaluation dimensions in the teaching assistant setting are comparatively concrete. Conceptual errors, citations of nonexistent material and answers outside the permitted scope all map onto score dimensions. The difficulty lies not in defining them but in wiring them into daily work: who reads the scores, when, and what changes afterwards.

Installing the tool only provides a place for the loop. Whether it runs depends on whether someone processes that batch of failed samples every week.
`;export{e as default};