var e=`---
title: The unified lifecycle of comparison, observation, verification, and delivery
date: 2026-09-04
category: ai-basics
summary: How MLflow places experiments, traces, evaluations and the model registry on one lifecycle, and why that structure matters for organisational governance.
tags: [framework, evaluation, observability, mlflow, experiments, lifecycle]
keywords: [MLflow, experiment tracking, tracing, model registry, model lifecycle]
draft: false
---

One question recurs in quarterly reviews: why the current build was chosen. An evaluation report records a pass rate in a document; a trace dashboard reports a different number; the registry holds a version string and a short note; the release record sits in a ticketing system. Each artefact is internally correct, and together they fail to agree, so the gap is closed from someone's recollection.

What distinguishes MLflow is not the mere combination of experiment tracking and tracing. The project places experiments, traces, evaluations and the model registry on one lifecycle, where the four objects carry four kinds of judgement: comparison, observation, verification and delivery. Remove one link and the chain breaks at that point. This section follows that chain and analyses the role and cost of each object.

## The experiment as a comparison container

MLflow began with experiments, which originally recorded training parameters, metrics and artefacts. Its README now extends the term to tracing, evaluation, prompt optimization, and comparisons between models and applications.

The change concerns the container rather than the fields. A run answers what one execution did; an experiment answers which approaches the organisation compared and what it concluded. Once prompts and applications fall within its scope, the experiment becomes the formal container for comparing AI solutions: a new prompt version and a new agent orchestration can share one comparison frame, and conclusions need not be scattered across documents.

Prompt optimization belongs in the experiment for the same reason. Tuning a prompt and tuning a hyperparameter follow one method: change a variable, run a batch of samples, observe the metric. The difference is that samples and metrics are more subjective, and the judgement requires human review. If the two activities live in separate tools, comparison results do not accumulate; in one container, the twentieth attempt can read what the first attempt recorded.

## Traces share the observation layer with experiments

Both the README and the TypeScript SDK list traces among the core capabilities. The placement is a structural position rather than a feature completion: observation of application behaviour sits on the same layer as experiments, evaluation and feedback, not in a sidecar monitoring stack.

Separation usually has a historical cause: the tracing tool predates the platform. Once the two live in different systems, "quality dropped this week" and "what changed in last week's experiment" cannot point at each other, and debugging degrades into guessing across systems. On one platform a trace carries context: the model version serving the call, the prompt version, and the experiment that produced it.

Feedback follows the same pattern. A complaint that lands only in a support queue remains a complaint; one recorded on the trace layer arrives with its scene — the call, the context, the model's answer. Whether the same sentence becomes an evaluation sample depends on whether that scene was preserved.

## Evals as a lifecycle stage

MLflow's evaluation examples and LLM examples both write evaluation results directly back into tracking and connect them to model selection, verification thresholds and downstream use.

The implication for process is stronger than it appears. An evaluation result that exists only as an external report can be cited but not inherited. Written back into tracking, it has a fixed position: it follows the experiment, decides whether the version may enter the registry, and hands the conclusion to deployment. A result that lives only in a personal notebook and a slide deck does not exist from the platform's perspective.

Verification thresholds follow the same logic. A threshold held in individual experience is a personal habit; written into the same record, it gives the next version a comparison baseline. The real risk in quality management is renegotiating the standard each time, not a strict standard.

## The consequences of a missing registry

A platform with tracing and evaluation alone can present good diagnostic results, yet it struggles to carry organisational governance. Governance takes effect at the moments a model is accounted for, approved and replaced.

MLflow writes those moments into one set of platform semantics: how a model is compared, how it is accounted for, how it enters the registry, how it is deployed. Comparison depends on the conclusions from experiments and evaluations; deployment depends on the registry version as an anchor. A complete chain lets responsibility attach to a concrete owner; a broken chain leaves traces that explain symptoms but not change.

The word "accounted for" deserves expansion. The registry is not only a model store; it must answer which version is serving traffic and who approved that version. Without the first, an investigation has no starting point; without the second, an incident reaches only "somebody deployed". Observability tools do not answer either question, and therefore cannot replace the registry.

## A five-box self-check

A self-check is more direct than reading documentation. List experiment, trace, eval, registry and deployment as five boxes and write the owner in each. A box marked "nothing" or "someone's script" indicates a break; if the five boxes span three or four systems, the current form is tool stitching rather than a unified lifecycle.

Teams that have stitched systems know the pattern: quality drops, traces locate the bad samples, last week's experiment records are found elsewhere, the registry confirms the version, and a day passes. The process completes, but the cost concentrates in switching; switching cost does not decline with time, it rises with each added system.

The test reduces to one sentence: can a single platform say why this model is the current version, who verified its behaviour, and when it was released? A stitched stack still runs, but each stage adds a manual hand-off, and hand-off errors do not raise alarms. The value of a unified lifecycle is that comparison, observation, verification and delivery point to one record, not that it accumulates features.
`;export{e as default};