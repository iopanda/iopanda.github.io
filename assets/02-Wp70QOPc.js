var e=`---
title: Capabilities and limits of large language models
date: 2026-09-02
category: ai-basics
summary: Capability and failure in large language models come from one next-token objective, and hallucination, staleness, context limits and non-determinism need system design and evaluation.
tags: [ai-models]
keywords: [hallucination, context window, prompt injection, retrieval-augmented generation, model evaluation]
draft: false
---

Large language models produce reliable output for rewriting, summarization, classification, generation and pattern discovery, and at the same time they invent facts, stop learning at a training cutoff, remain bounded by a context window, and return different answers across calls. These behaviors are not separate defects. They are two projections of one training objective: the model fits the conditional distribution of the next token given its context, not a verifiable record of the world. Engineering decisions therefore cannot rest on whether a model is "smart"; they must identify the conditions that trigger each failure and install the corresponding system controls.

## Capability and limitation share one mechanism

Capability is the ability to generalize statistical patterns from training data to new inputs. Limitation is the failure of the same mechanism when information is thin, the input lies outside the training distribution, or nothing verifies the output. Both must be considered together because the model has no built-in known/unknown switch and does not volunteer its uncertainty. Fluency follows from the quality of the language fit; factual accuracy requires traceable evidence, and the two are not guaranteed by the same condition.

The training objective of an autoregressive model is

$$
\\mathcal{L}(\\theta)=-\\sum_{t=1}^{T}\\log P_\\theta(x_t\\mid x_{<t})
$$

The loss constrains the conditional probability of the next token and contains no term for whether the proposition is true. Four pairings follow: fluent generation with possible falsehood; a large store of remembered text with knowledge frozen at the cutoff; long input handling with invisible text outside the window; novel answers each time with the impossibility of exact reproduction. These are direct consequences of the objective, not occasional engineering accidents.

Misjudging the boundary is more dangerous than the limitation itself. Overestimation feeds model output straight into databases or actions, so hallucinations contaminate data and mistakes become incidents. Underestimation keeps humans in every loop for work that could be automated, and the cost advantage disappears. The boundary determines the architecture: retrieval covers some gaps, tools cover others, output validation intercepts the rest, and expensive judgments keep a human in the loop.

## Five fitting tasks

A language model is a machine for continuing text under constraints. It performs well wherever a task can be expressed in language and the answer lies in the regularities of language. Rewriting changes style, tone or length while preserving meaning, at the cost of dropping qualifiers. Summarization compresses long text into points; attention can locate the important parts, but key numbers need spot checks. Classification maps text to preset categories or extracts fields; it is continuation with a restricted output, a few examples usually suffice, and domain drift requires re-evaluation. Generation covers drafts, code and brainstorming, with quality variance that calls for a review gate. Pattern discovery finds regularities, clusters and anomalies in unstructured text, but a discovered pattern may be coincidence and must be verified.

These five are the building blocks of applications above them. The first decision is which category the task belongs to; the second is whether prompting, retrieval-augmented generation (RAG) or fine-tuning is the right implementation path. Tasks that are easy to verify and cheap to get wrong are candidates for automation; the rest need stronger output constraints and review.

## Four structural failures

All four failures share one root: the model has learned what text looks like, never what the world is. The objective maximizes next-token probability rather than building a checkable fact store, so these failures can be reduced but not removed.

| Failure | Immediate cause | Main mitigation |
|---|---|---|
| Hallucination | Generation takes the most plausible continuation; rare details are averaged out in training | Retrieval with cited sources, prompt instructions for unsupported claims, low temperature, human review |
| Staleness | Knowledge is frozen in parameters at the training cutoff and cannot be edited per record | Tool calls, search, database queries |
| Context limit | Attention is bounded by the window; the model keeps no state across calls | Summary compression, retrieval slices, task decomposition |
| Non-determinism | Default decoding samples from a distribution; randomness grows with temperature | Zero temperature, fixed seed, schema constraints, repeated sampling in evaluation |

Hallucination is fluent output that contradicts the facts or the supplied material. Training and alignment generally reward giving an answer over admitting ignorance, and rare details are averaged out in parameter compression. IBM's conclusion is that hallucination can be reduced substantially but not eliminated, so a system should assume occasional invention.

Staleness means the model will not announce that its knowledge is out of date, and parametric knowledge does not support record-level incremental edits. Time-sensitive work should call tools, search or a database and let the model query rather than recall.

The context limit means anything outside the window does not exist for the model. Content inside is a temporary workbench for the current call; the model itself keeps no state across calls, so history must be supplied again by the system. Research also finds that models use the middle of very long contexts less effectively than the beginning and end, a phenomenon known as lost in the middle.

Non-determinism complicates testing, reproduction and reconciliation. Random sampling occurs only above temperature zero; at zero the decoder takes the most probable token, though hardware and parallel execution can still produce small differences. Factual and code tasks should use low or zero temperature with a fixed seed, constrain the format with a schema, and evaluate over repeated samples rather than one run.

## Risks amplified inside a system

A defect at a single point becomes a security and compliance risk once the model reads external data and holds tool permissions. The OWASP Top 10 for LLM Applications (2025) ranks prompt injection as LLM01 and sensitive information disclosure as LLM02, and lists excessive agency as LLM06. These are engineering risks, not model quirks to tolerate.

Prompt injection is input that changes model behavior so it follows an attacker's instruction. The hidden instruction may sit in a user question or in the body of a web page, document or email. Because the model cannot reliably separate instruction from data, the system needs that separation, output validation, least tool privilege, and no reliance on the system prompt as a security boundary. Sensitive information disclosure is output carrying memorized training data or context secrets, countered by redaction, data minimization and secret isolation. Bias originates in the training corpus, so evaluation should be stratified and sensitive cases reviewed by hand. Copyright risk comes from verbatim reproduction of protected text and requires similarity checks and legal review. Over-automation is permission granted too broadly, letting a hallucination delete data, place an order or send mail.

The common pattern is that most of these are not a capability deficit. The system treats model output as trusted fact or trusted instruction. Defenses belong in systems and processes, not in the assumption that the model never errs.

## Evaluation and layered responsibility

Evaluation answers reproducibly whether a model works for a particular task; the answer cannot be inferred from a few demonstrations. A model that is strong on average can behave very differently in a specific domain and input distribution. Evaluation has three steps. Task definition specifies inputs, outputs, success criteria and the cost of error. The evaluation set covers typical, boundary and known failure cases rather than only the happy path. Continuous metrics run in production, because models are replaced and inputs drift, and the metrics must raise an alarm.

Responsibility is allocated by where prevention is possible. The model layer selects an appropriate model and states its limits honestly; a model card is the minimum. The system layer assumes the model may be wrong and adds retrieval, guardrails, output schema validation, least privilege, audit logging and continuous evaluation. The human layer judges where an error is expensive and owns the final output. A workable rule is that whoever presses the button last must be able to check the result. Full automation rests not on model reliability but on low error cost and on a system that can detect and roll back failures.

## Key points

- Capability and limitation share the next-token objective; fluency does not imply factual correctness.
- Hallucination, staleness, context limits and non-determinism can be mitigated but not removed.
- Prompt injection, sensitive information disclosure and excessive agency are system risks, addressed through permissions, validation and process.
- Evaluation starts from task definition and error cost, then uses failure-covering sets and continuous metrics.
`;export{e as default};