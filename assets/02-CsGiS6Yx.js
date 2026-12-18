var e=`---
title: Phoenix capability structure: an evaluation loop built on tracing
date: 2026-09-03
category: ai-basics
summary: How Phoenix's tracing, evaluation, datasets, experiments, and MCP capabilities depend on one another, and the order in which they pay off.
tags: [ai-tooling, phoenix]
keywords: [LLM tracing, evaluation, versioned datasets, experiments, prompt management, MCP]
draft: false
---

Phoenix's README lists eight core capabilities: Tracing, Evaluation, Datasets, Experiments, Playground, Prompt Management, PXI and Remote MCP Server. They are not an independent feature menu; they form a single evidence chain. The platform first records what the application actually did, then judges whether the result was good, then turns samples, comparisons and edits into a repeatable workflow.

The ordering carries engineering meaning. Tracing comes first because every other capability consumes traces as raw input. Adding capabilities does not change that dependency. Understanding the division of labour and the order of introduction is a precondition for deciding which features belong in a given stage.

## Tracing as the evidence layer

A trace records one complete run: a request from entry to exit, with agents, tasks, tools and retrieval each unfolded into spans. Phoenix uses OpenTelemetry for transport and semantics and OpenInference conventions for LLM-specific attributes, so data from different frameworks and model providers lands in one structure. Without that common structure, cross-project comparison is not possible.

For a product team, this layer changes the form of feedback from a subjective impression into analysable objects: which passages retrieval returned, what a tool handed back, what context the model saw. In agent systems one final answer may span several tool calls and retries, and a wrong argument anywhere in the chain surfaces as lower output quality. Inspecting only the final answer cannot locate the failing layer; the full span tree can.

## From trace evidence to quality judgments

Evaluation leverages LLMs to score application performance, covering response and retrieval evals. A response eval judges whether the final answer meets requirements; a retrieval eval judges whether the retrieved material is sufficient. RAG failures mix these causes: a wrong answer can come from nothing relevant being retrieved, or from the right passage being retrieved and then ignored. Evaluating them separately distinguishes whether the index or the prompt needs work.

Quality judgments need a stable reference. If the sampling scope, judge model and criteria change from run to run, scores are not comparable. Evaluation results support a claim about whether a change helped only when they are paired with a fixed dataset and fixed metric definitions.

## Versioned datasets and experiments as the comparison frame

Datasets are versioned, and the README names their uses: experimentation, evaluation and fine-tuning. Versioning makes the sample set traceable: whether a repaired bad case now passes, whether the repair introduced a regression, and how several prompt, model and retrieval strategies perform on identical examples. Important samples move from one-off debugging artefacts to long-lived assets.

Experiments are defined as tracking and evaluating changes to prompts, LLMs and retrieval. Their value lies in placing a change and its baseline in one comparison frame, so decisions rest on a shared result. Without fixed datasets and experiment records, tuning conclusions depend on memory, cannot be verified, and cannot be transferred between team members.

## Prompt management and MCP inside the edit loop

Playground replays recorded LLM calls, swaps models and adjusts parameters. Prompt Management handles version control, tagging and experimentation for prompts. Together they connect debugging to editing: changes usually begin from a real trace rather than an abstract idea detached from production.

PXI (Phoenix Intelligence) is a built-in AI engineering agent for debugging traces, iterating on prompts and navigating the product. The Remote MCP Server exposes an instance's \`/mcp\` endpoint to MCP clients such as Claude Code and Cursor, which can then query traces, datasets, experiments and other platform assets. The set of platform users therefore grows from people to include coding agents.

## Capability dependencies and adoption order

| Capability | Question it answers |
|---|---|
| Tracing | What the system actually did |
| Evaluation | Whether those results can be trusted |
| Datasets | Which samples deserve to be kept |
| Experiments | Whether a change produced a real improvement |
| Prompt Management / Playground | How to shorten the path from edit to verification |
| PXI / Remote MCP | How people and agents operate those assets directly |

For most teams tracing pays off first because it addresses the incident already happening. Response and retrieval evals come second, giving quality a scale. Datasets and experiments compound with use. Prompt management, MCP and PXI sit closer to the capability ceiling and rarely justify a purchase on their own.

That order also dictates a sensible introduction path: diagnose first, systematise later. Doing the reverse, building an eval suite for months before hunting for problems, usually produces an eval that measures something other than the real pain.

## Key points

- Tracing is the source evidence for every other capability; it determines whether evaluations have context, datasets have provenance and experiments have a baseline.
- Response and retrieval evals locate different failures and should not be collapsed into one metric.
- Versioned datasets and experiment records turn tuning claims into reproducible comparisons.
- Playground, Prompt Management and MCP shorten the path from a real trace to verification and extend use to coding agents.
- The capability set keeps growing, but tracing still supplies the platform's first-order value.
`;export{e as default};