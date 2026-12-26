var e=`---
title: Layered observability architecture for a course TA agent
date: 2026-09-04
category: ai-basics
summary: A five-layer observability structure for a course TA agent, covering traces, diagnosis, evaluation, experiments and a workbench, and how failure samples become comparable datasets.
tags: [framework, evaluation, observability, phoenix]
keywords: [course teaching assistant, retrieval-augmented generation, trace diagnosis, failure samples, experiment comparison]
draft: false
---

A course TA system rarely fails by refusing to answer. A student asks whether the deadline for the third assignment can be extended; the assistant replies fluently and politely, cites an academic regulation, and applies it to the wrong course. Such responses often survive manual spot checks because nothing looks broken on the surface. As similar cases accumulate, the quality question shifts from whether an answer exists to why answers drift along particular paths.

Phoenix enters this picture as more than another monitoring screen. It exposes retrieval, prompts, tool calls and agent steps as objects that can be analysed, compared and tested. This section uses the course TA scenario to discuss how an observability stack can be divided into layers, how objects pass between them, and what costs the choice carries.

## Failure modes and triggering conditions

While the concern is coverage — whether an answer exists at all — logs are sufficient. Once the concern becomes distortion along specific paths, logs no longer suffice, because diagnosis requires a trace that exposes internal steps. The more reliable signal is coupling among retrieval, tool calls and prompt versions. After a prompt change, retrieval relevance may stay flat while citations disappear; after a chunking change, tool calls may begin firing early for one class of question. Single-point observation cannot separate these effects.

Two further conditions matter in practice. The team needs open traces to locate agent runtime failures rather than only the subset a vendor chooses to surface. Failure samples also carry durable value and should be retained as a dataset instead of dissolving into chat history once an investigation ends. Both conditions determine whether a tool supports sustained diagnosis or only one-off inspection.

## Five layers of observation

The recommended structure divides responsibilities into five layers, with the same objects passed between adjacent layers.

The trace layer records course question answering, retrieval, tool calls and agent steps. Its value lies in reconstructing one answer as an ordered chain rather than leaving it as a final block of text.

The diagnosis layer organises investigation around OTEL and OpenInference spans. A shared span vocabulary allows data from different frameworks and services to be read in alignment, which matters when retrieval, tooling and model serving are deployed separately.

The evaluation layer turns failure samples into datasets. Order matters here: a dataset is a downstream product of diagnosis, and its content should come from real failures rather than from a pre-designed exam. Retaining the inputs that exposed a class of failure is more reliable than reconstructing questions from memory later.

The experiment layer compares prompt, retrieval and model configurations. It works only when the dataset is fixed and metric definitions are consistent; otherwise the difference between two runs cannot be attributed.

The workbench layer presents these relationships together in Phoenix. The five layers are five views of one problem, not five independent systems.

## Criteria for tool selection

Reading this choice as a claim that Langfuse is inadequate misstates the argument. Langfuse is more complete on the product side, where prompt management, feedback collection and team collaboration are its strengths.

The current bottleneck in a course TA system lies elsewhere: open-ended trace diagnosis, root-cause analysis across complex call chains, and experiments that compare a handful of versions. These questions do not yet have settled answers, so they require iterative observation. When the requirement becomes codifying an established process for several teams, the choice naturally moves toward a platform.

Before selecting a tool, the team should determine whether it lacks a reusable process or the visibility to understand system behaviour. Introducing a workbench to a team missing a process tends to produce a collection of unmaintained charts; introducing a platform to a team missing visibility tends to produce a complete process that still cannot explain failures.

## Three items before adoption

> List three items for the TA system: the five spans most worth tracking, the most common failure samples, and the two experiment variables most worth comparing. Then state in one sentence whether the system needs an integrated platform or an open diagnosis workbench.

Five spans force the team to identify where the chain breaks. Failure samples force “it feels wrong” into concrete inputs. Two variables force the team to state the hypothesis under test. If the three items cannot be written, the problem has not reached the stage that needs a tool; if they can be written but not acted on, data was not retained or the chain was never connected.

Quality problems in a course TA system accumulate slowly rather than erupting on a single day. A tool can do no more than leave an auditable record while they accumulate.

## Key points

- Course TA failures often involve the wrong cited regulation rather than an explicit refusal, which makes manual spot checks unreliable.
- The trace layer reconstructs a single answer as an ordered chain; the diagnosis layer relies on OTEL and OpenInference span semantics to align services.
- Failure samples should become datasets during diagnosis and then serve as a fixed baseline for experiment comparison.
- Platforms and workbenches answer different questions; when diagnosis is the bottleneck, an open workbench fits better, provided the team accepts integration and process-design costs.
`;export{e as default};