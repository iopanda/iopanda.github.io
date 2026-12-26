var e=`---
title: From failing traces to reusable evaluation assets
date: 2026-09-04
category: ai-basics
summary: Traces, scores, datasets, and feedback form one chain whose value lies in turning production failures into rerunnable evaluation assets.
tags: [framework, evaluation, observability, langfuse, traces, datasets, feedback]
keywords: [traces, scores, datasets, feedback loop, trace graph]
draft: false
---

When a production answer drifts from the expected response, the usual response is a screenshot in a chat channel and a wait for the next occurrence. Days later the same failure returns, and the original input, retrieved passages, and model output can no longer be reconstructed. Langfuse's design around traces, scores, datasets, and feedback matters less as a set of features than as an ordering: a trace enters, a score records a judgement, a dataset accumulates samples, feedback flows back, and the next evaluation or prompt and model revision consumes it. Once that ordering holds, a failure becomes a rerunnable input instead of a screenshot. Three implementation notes in the repository — score analytics, dataset actions, and trace graph view — describe the same arrangement: these objects are managed entities inside the platform, not transient fields on a screen.

## Traces as evidence

Traces occupy the centre of the platform, and the traced scope covers application logic such as retrieval, embedding, and agent actions. That scope defines the primary question: what a particular request did, with service availability a secondary concern. Three uses follow: reconstruct concrete behaviour, locate failing samples, and convert those samples into dataset and evaluation inputs.

A log is organised around timestamps and error codes; a trace is organised around causality. The user input, the retrieved passages, the context actually shown to the model, the number of tool calls, and the step where behaviour began to diverge together form an auditable record. A log entry can establish that a request occurred; it cannot establish why the result looked as it did, and that second question consumes most debugging time. Granularity determines what the trace supports. Recording only request and response allows a judgement about answer quality. Recording retrieval and tool calls allows a distinction between failures in retrieval and failures in generation. The two point to different remedies: one changes the data source, the other the prompt.

## Scores as comparable signals

Scores have a dedicated analytics module supporting statistics, comparison, time series, and visualisation. An auxiliary field rarely receives that investment. The design treats a score as a quality-signal object whose state is independent of any single trace. Once quality is comparable, a team can quantify whether the current version is better than the previous one. Comparability also requires placement on a shared timeline: how scores move after a prompt change, which sample class degrades most after a model change. Such questions require scores that remain stable, aggregate cleanly, and can be reviewed retrospectively.

A score carries an additional constraint: it must attach to a concrete object. When one request holds both a trace and a score, comparison has a location. Scores that exist only inside a dashboard can show an aggregate shift but cannot identify which class of input changed.

## Dataset write rules

The dataset documentation is short but strict: items must be written through dedicated mutation functions, names are validated, and upsert semantics are managed by the platform. These constraints are prerequisites for treating a dataset as an asset. A single write path makes provenance traceable. Validated names let other members reference a case reliably. Explicit upsert semantics update an existing case instead of producing duplicates. Together they turn an ad hoc collection of samples into a formal test asset. Assets are reusable, traceable, and citable; ad hoc collections cannot be located in the following quarter.

The absence of versioning is a related weakness. Delete one case today, add two tomorrow, and a later comparison of two regression runs cannot establish which input set each run used. Managing cases through upsert semantics forces the team to accept that these samples will persist.

## Closing the feedback loop

The valuable action follows the failure. The intended path is to locate the problem from the trace, attach scores and human feedback, settle the record into a dataset item, and route it into later evaluation and regression. If any of the four steps is missing, feedback decays into scattered comments. Stopping at scoring records the problem without fixing it in place. Stopping at labelling leaves the tag where it was, so the next evaluation begins from zero. Only a dataset item turns an accidental failure into a case that every later regression checks.

This is also where a platform route differs from point tools. A scoring tool supplies a number and a labelling tool supplies a tag, and neither knows about the other. When traces, scores, feedback, and datasets share one platform, a failure has a chance to become a case the next release will not repeat.

## What the trace graph adds

The trace graph is a read-only agent graph renderer that presents observations, steps, hierarchy, and happened-before relations. The read-only property is informative: the view exists for comprehension, not modification. A flat list of spans carries limited structure. When an agent branches, nests, and makes parallel calls, which event preceded which often matters more than what happened, and an incorrect order changes the conclusion. A separate graph view indicates that Langfuse does not reduce traces to a single list. Complex agent behaviour is not linear, and a display layer that imposes linearity forces the person debugging to rebuild the graph mentally.

## Takeaways

- A trace is valuable for causality and granularity; granularity determines whether retrieval errors can be separated from generation errors.
- A score is a comparable quality signal only when it has independent analytics and attaches to a request.
- Dataset write, naming, and upsert constraints make an asset traceable and reusable.
- A failure enters continuous regression only after it becomes a dataset item.
- The trace graph presents hierarchy and ordering in a read-only view intended for comprehension, not modification.

A practical check is to write out the chain trace → score → feedback → dataset → eval and decide whether existing failures have become reusable assets. When the answer is no, the missing element is usually not a tool but the step skipped along the chain.
`;export{e as default};