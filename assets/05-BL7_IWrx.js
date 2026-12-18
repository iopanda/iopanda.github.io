var e=`---
title: An MLflow governance architecture for course teaching assistants
date: 2026-09-04
category: ai-basics
summary: Once a course teaching assistant becomes an organisational asset, its models, prompts, traces, evaluations and deployments need a single governance surface. The layering, boundaries and adoption risks are examined in that setting.
tags: [framework, evaluation, observability, mlflow]
keywords: [MLflow, prompt registry, model lifecycle, platform governance, AI observability]
draft: false
---

In the first week of term, call volume for the course teaching assistant rose to six times its normal level. The curriculum team reported that answers had drifted from the course material. Operations noted that a prompt version had been replaced the previous day. The data team asked whether the previous semester's evaluation results could be compared. The three statements referred to three systems, and none could confirm that the others described the same version.

The question is no longer whether the assistant is a useful LLM application but which assets the system comprises and who is accountable for each. Models, prompts, traces, evaluations, feedback, artifacts and deployments all have owners and can each cause an incident. MLflow's role here is not to display the shape of a LangChain trace but to bring these assets under one governance surface.

## From a single application to an organisational asset

In its early form the assistant consists of one prompt, one retrieval index and one chat interface. Tool choice is wide open at this stage, and exported conversation logs suffice for analysis.

The change appears once other classical machine learning services exist in the same organisation, such as course recommendation, dropout prediction and content scoring. Each already has its own tracking, registry and deployment process. After the assistant is introduced, both sides exchange data, evaluation criteria must be reconciled twice, and the live version must be assembled across systems.

A second signal is audit. Course material has versions, answers carry accountability, and student data carries access restrictions. When governance and audit outweigh point diagnosis, the central question shifts from how to tune the application to who is accountable for the AI system.

Both signals are reconciliation problems rather than technical ones. The curriculum team needs answers to match the material, the data team needs to know which cohort's data produced an evaluation, and operations needs the live version to match the approved one. Once reconciliation enters the picture, tools are judged by whether their records line up, not by how pleasant they are to use.

## Governance layers and cross-layer references

The recommended architecture is not complicated; the difficulty lies in naming an owner for each layer. The tracking layer holds experiment runs, metrics and artifacts and answers which experiment was better. The tracing layer holds traces of agent, RAG and tool calls and answers which path a request took. The evaluation layer holds datasets, metrics and validation thresholds and answers whether a version clears the bar. The prompt and model layer holds the prompt registry and model lifecycle and answers which version was approved for release. The platform layer sits above the other four and governs them in MLflow.

In isolation each layer has a more specialised tool; together their value lies in cross-reference: a low-scoring trace points to a specific prompt version, an evaluation traces back to the dataset it used, and a deployment states what changed relative to its predecessor. Without a shared platform, that ability to line records up depends on manual assembly.

Threshold placement in the evaluation layer requires the most negotiation. Thresholds that are too loose turn evaluation into a formality that every version passes. Thresholds that are too tight block the assistant repeatedly, and the curriculum team bypasses the process to edit prompts directly. The numbers matter less than being written down, explained by a single person and enforced by a single platform. When defaults are scattered across three people's heads, evaluation degrades into opinion.

## Boundaries with specialised observability tools

MLflow is not chosen because Langfuse is weak. If the problem were limited to observability for LLM calls, trace inspection, cost accounting and feedback collection, Langfuse would be the direct choice.

The centre of gravity in this case is different: mixed AI assets require unified governance, registry, deployment and tracking need to be one system, and classical machine learning must coexist with generative AI. None of these concerns is about making the trace view look better. Langfuse would also work, but the assistant's models and the recommendation models would still live in two separate table structures, and audit would still be manual.

This is therefore not a choice of observability tool but a choice of governance foundation. An observability foundation can be replaced; replacing a governance foundation moves organisational processes with it.

## Three risks of over-platforming

The first risk is platform weight. A system handling a few hundred conversations per term, with a registry, gateway, permission model and artifact store, may cost more to operate than it saves. The platform is not inadequate; it arrives too early.

The second risk is organisational cost. Once the platform is unified, someone must decide who may edit a prompt, who may approve a deployment and whether a version that misses its evaluation threshold may still ship. The platform supplies no answers; it makes those questions impossible to avoid.

The third risk is LLM-native depth. Trace views and prompt management on a general platform are usually less refined than tools dedicated to that purpose. The team accepts a trade: some single-point experience in exchange for keeping assets on one ledger.

These three risks stack over time rather than sitting side by side. The first two months after launch are the most difficult: the old process is not retired, the new one is unfamiliar, and both must be followed, which looks like a productivity regression. Surviving that period requires knowing what is purchased: the ability to establish six months later who approved a change, not days saved this month.

## Assessing fit

A course-ta-mlflow-card can be written for experiments, traces, evals, artifacts, registry and deployment, naming for each item either a layer of MLflow or an external system.

A concluding sentence states whether the system is closer to a single product or an organisational AI platform asset. If the former, the platform should wait. If the latter, the question is no longer tool selection but ownership and audit of those assets, which is precisely where MLflow sits.
`;export{e as default};