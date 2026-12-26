var e=`---
title: "MLflow in the evaluation tool landscape: route and selection boundaries"
date: 2026-09-04
category: ai-basics
summary: Comparing MLflow with Langfuse, Phoenix, promptfoo and DeepEval shows that its unified-platform route rests on specific assumptions, with distinct fit conditions and two common selection errors.
tags: [framework, evaluation, observability, mlflow]
keywords: [MLflow, Langfuse, Phoenix, promptfoo, DeepEval, platform governance]
draft: false
---

Placing MLflow, Langfuse, Phoenix, promptfoo and DeepEval side by side invites the question of which is best. That question assumes the five are substitutes, but they share neither an axis nor an abstraction level.

A more precise division: Langfuse is a productised, LLM-native observability platform; Phoenix an open observability and diagnostic workbench; promptfoo a CI-style regression and red-teaming framework; DeepEval a code-first evaluation library; MLflow a general-purpose platform for AI engineering. The first four each cover one link; MLflow aims at the foundation.

## Positional differences and a shared question

The comparison with Langfuse reduces to features such as the trace view's appearance or dashboard smoothness. The substantive difference is positioning. Langfuse starts from the LLM application and designs around a single call, a single chain and a single piece of feedback. MLflow starts from the model lifecycle and treats LLMs as one more class of asset to be managed.

The difference with Phoenix lies in openness and mode of work. Phoenix is a diagnostic workbench where engineers inspect data, locate problems and test hypotheses. MLflow leans more heavily towards a platform foundation, with experiments, models, traces and evals in one place, at the cost of flexibility for point diagnosis.

The difference with promptfoo lies in form. promptfoo is a test framework that runs in CI and outputs pass or fail; MLflow is an organisational platform that produces traceable asset changes. The first answers whether this commit introduced a regression, the second what state the system is in.

The difference with DeepEval lies in abstraction level. DeepEval lets teams write evaluation cases in code, much like unit tests; MLflow provides recording, comparison, approval and deployment. The first suits teams with strong engineering habits, the second organisations operating under process constraints.

These four differences point to one question: is something missing in a link, or in a governance surface? A missing link can be supplied by installing a library or starting a service within days. A missing governance surface requires answering where assets live, who approves versions and what is inspected on failure; only then does tool choice become meaningful. Using link-level tools to build a surface leaves the middle layer empty; using a governance platform to fill a single link pays for a problem that does not exist yet.

## The assumption behind the unified-platform route

Together, the four differences yield a conclusion that is not immediately intuitive: MLflow is not an enhanced version of any one tool but a separate route. That route rests on an assumption — classical machine learning and generative AI coexist, registry, deployment, tracking, tracing and eval must align in one place, and platform governance is itself the main problem.

Accept it and much of the design becomes easy to explain: why registry preceded tracing, why artifacts and metadata carry weight, and why the gateway, prompts and cost control share one product surface. All of it serves keeping assets manageable in one place.

Reject it and many of those designs look redundant. One LLM product line, three prompt versions and two engineers do not generate a governance requirement; the only question is why the answer was wrong this time.

## Fit conditions and misfits

The fit cases share three features: more than one asset class, a process involving several people, and a need for traceability when something fails. Classical machine learning and generative AI coexist; registry, deployment, tracking, tracing and eval require unification; platform governance ranks high on the agenda; and the team needs a unified asset and audit surface. When all four conditions hold, MLflow's position is stable.

The last condition is the one most often skipped. Assets can be inventoried and processes drawn, but traceability has no progress bar and rarely enters a schedule without someone pushing. Yet it is the platform's core value: the first three can be sustained by people for a while, the fourth cannot, because the incident requiring traceability tends to occur after the decision-maker has left.

Misfits are equally clear: Langfuse for LLM-native tracing alone, Phoenix for an open diagnostic workbench alone, promptfoo for CI regression alone, DeepEval for evaluation cases in code alone. None is a fallback; each solves the problem at the correct level.

## Two selection errors

One common error is adopting MLflow in every small project because it has all the features. Each project then carries a registry, a permission model and an artifact store when it only needs a panel that displays traces clearly. Platform weight is justified only when governance demand exists.

A subtler error runs the other direction. A team already on MLflow meets an LLM debugging problem, adds a specialised tool, and ends up with traces in two places, two evaluation criteria and two permission entries. This is usually not a platform gap but a failure to treat the existing platform as a constraint. Selection begins not with a comparison table but with an acknowledgement of existing assets.

## Recording the conclusion

The selection conclusion should fit in three sentences. Classical machine learning and generative AI assets coexist, unified tracking, registry, deployment, tracing and eval are required, and MLflow is chosen. The team accepts that its point experience trails specialised tools, trading that experience for governance value. If only one LLM product line remains and no audit requirement exists, the platform should be re-evaluated.

The value is not persuasion but a written record of the reasoning. Comparison tables are easy to produce; teams able to state their route and why are rarer.

When those three sentences cannot be written, the cause is usually not weak documentation but conditions that have not yet formed: assets still fall into one class, no one has raised audit, or the release approver is undecided. In that situation any choice is unlikely to go badly wrong, because the real difficulty has not arrived and switching later is possible. Conversely, when the conditions do hold but selection still follows link-level thinking, the cost usually appears a year later as an inability to reconstruct events.
`;export{e as default};