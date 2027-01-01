var e=`---
title: Model cards: elements and writing process of structured release documentation
date: 2026-09-03
category: ai-basics
summary: Callers see only an interface, with no view of training history, evaluation evidence or known risks. A model card compresses this into one structured page for safe use and accountability.
tags: [model-card, documentation]
keywords: [model card, intended use, known limitations, datasheet, version management]
draft: false
---

A bug arrives from production: a student reports that the assistant said the final exam counts for 60% of the grade, while the syllabus states 40%. Investigation cannot establish which model version produced the answer, because the API backend has hosted base, SFT, LoRA and DPO builds, and the log holds only a timestamp and a paragraph of text. A model card addresses this traceability problem: it ships with the model and states what the model is, what it can and cannot do, where the evidence comes from, and who maintains it.

## What the release document is for

Promotional material shows the model's best side; a model card must voluntarily record adverse information: which inputs make it fail, which inputs should not be supplied, which ranges the evaluation covered, and which ranges were never evaluated.

The practice originates in the paper "Model Cards for Model Reporting" from a Google team. Its premise is that models are increasingly used in high-impact settings, so a publisher should attach a document describing performance characteristics, state intended use, and reduce the risk of deployment in unsuitable contexts. The suggested sections in the paper are model details, intended use, factors, metrics, evaluation data, training data, quantitative analyses, ethical considerations, and caveats and recommendations.

A model card and a datasheet are companion documents. The datasheet answers how the data was obtained and how licence and PII were handled; the model card answers what the model itself is. Data-governance records enter the model card through the datasheet link.

## Division of labour among related documents

When a repository holds several documents, they are easily confused. Distinguishing them by "who reads it and what it answers" clarifies their roles.

| Document | Question answered | Primary reader | Update cadence |
|---|---|---|---|
| README | how to install, how to call, example code | developers | on code changes |
| Datasheet | training data sources, licence, PII and deduplication handling | trainers, auditors | on data changes |
| Evaluation report | whether this version may ship and under what conditions | decision makers | per evaluation |
| Model card | what the model is, what it can and cannot do, evidence and maintainer | users, release review | on model version changes |
| Runbook | production latency, cost, error rate and incident handling | operations | continuous |

The README explains calling, the datasheet governs data, the evaluation report decides release, the model card supports use, and the runbook describes operations. Together they form a complete evidence chain, and removing any link weakens auditability.

The model card and the README are the pair most often confused; on model hosting platforms they even share a page. The README serves people who want to run the code and may omit boundaries; the model card serves people who want to use and review the model and must state boundaries and failure modes. A README may report only strengths, while a model card must record risk. At release, all five link to one another: the README links to the model card at the top, the card cites the commit of the evaluation report and datasheet, and the runbook records the version actually loaded in production.

## Nine elements and their acceptance criteria

Combining the suggested paper sections with industry templates, a directly deliverable model card contains at least nine parts: model overview (model type, version, author), intended use (audience and task), out-of-scope use (prohibited scenarios and reasons), training data (what was learned, sources and licence, presence of PII), evaluation method (items, metrics, conditions), evaluation results (scores and failure locations), known limitations and risks (identified problems and mitigation status), maintainers and feedback (owner and contact), and version and rollback (version number, changes, reversion method).

Length is not the measure of quality; one page suffices when every section has substance, and "none" or "not applicable" requires a reason, such as "multilingual input was not evaluated, so non-Chinese input is out of scope", rather than a blank.

Intended use and out-of-scope use are written as a pair. Stating only that the model answers questions invites users to ask about weather or grades and receive fabricated answers. For the course assistant the pair reads roughly as follows: it serves course learners and answers concept and homework questions within the course material; real-time weather and news, medical, legal or financial advice, ghost-writing assignments, exam cheating and any high-stakes decision are out of scope, because the model has no live data and asking about weather can only yield fabrication.

Every number must trace to evidence. Evaluation results cite the specific section of the source report and the run record; "90% accuracy" alone is insufficient. Reproduction conditions are equally mandatory: date, model and adapter version, system prompt version, and command.

## Version header and writing process

The top of a model card usually carries YAML metadata recording the model name, version, base model, adapter, evaluation report, datasheet, deployment image and licence:

\`\`\`yaml
# top of model-card.md; version must match the adapter directory and the API image tag
name: course-ta
version: 1.0.0
base_model: Qwen/Qwen2.5-0.5B-Instruct
adapter: runs/course-ta/adapter        # the LoRA that passed acceptance
eval_report: reports/eval-report.md    # conclusion snapshot including safety results
data_card: data/data-card.md           # data licence + data register
deploy: api:course-ta:1.0.0            # API image, version matched one to one
license: see data-card.md (internal course use, training data not redistributed)
\`\`\`

That comment is the strictest rule in the file: a mismatch among the card version, the adapter directory name and the API image tag constitutes a release incident.

The writing order is fairly fixed. Start from the existing draft, where model ID, training purpose and rollback method usually already exist. Move the metric summary, safety ratios, failure categories and release conditions from the evaluation and safety reports into the evaluation method, results and limitations sections. Link training data sources, licence and PII handling from the data-governance document. Rewrite intended and out-of-scope use from the API caller's perspective, since the actual users are the programs calling the interface and the students behind them, not the trainer. Finally add the version header, maintainers and changelog, commit the file, and link the card from the top of the README.

The model card and the system prompt constrain each other. If the card states that the model refuses questions outside the course material, the system prompt must contain that requirement; the behaviour promised in the document must match the calling convention fixed during evaluation, or the evaluation conclusion no longer holds.

## Common defects and acceptance

Writing the model card as a promotional page is a frequent defect: "powerful, accurate, friendly" throughout, with no out-of-scope use, failure examples or risk description, which indicates insufficient understanding of the model's boundaries. Copying the evaluation report wholesale is also inappropriate: the report expires with each evaluation while the card updates with the version, so the two should cite rather than replace each other. Documenting training but omitting delivery is similarly common: without the system prompt, generation parameters such as \`do_sample=False\` and \`max_new_tokens\`, and the image tag, callers run the model with other settings and its behaviour diverges from the evaluation, invalidating every promise.

A model card is also a code artifact. Changes require a change record and review; treating it as a static file that is never maintained lets the manual degrade into incorrect documentation. A practical acceptance test is to ask someone who took part in neither training nor evaluation to read the card and answer what the model can do, what it cannot do, what the evidence is, and who to contact; an incomplete answer means the card is unfinished.

## Key points

- A model card is release documentation that must record failure modes and evaluation boundaries, not only strengths.
- The model card, datasheet, evaluation report, README and runbook serve distinct roles and link into one evidence chain.
- The nine elements cover overview, use, data, evaluation, limitations, maintainers and version, each with substance.
- Card version, adapter directory and image tag must agree, and changes require records.
- Promised behaviour must stay consistent with the system prompt and the calling convention used in evaluation.
`;export{e as default};