var e=`---
title: "Release review: the system-level decision before launch"
date: 2026-09-03
category: ai-basics
summary: Individually adequate governance documents do not guarantee an unbroken defence. Before launch, seven kinds of evidence are assembled into one checklist and a named owner signs a traceable release decision.
tags: [risk-review, release]
keywords: [release review, launch decision, rollback drill, monitoring alerts, sign-off]
draft: false
---

A release record can be one line: "Course assistant v1.0.0, approved, Zhang San, 2026-09-03". The question is whether that line expands into seven inspectable pieces of evidence: a data-flow register, a model card, a safety evaluation report, injection reproduction records, guardrail audit samples, a monitoring baseline and a rollback drill log. The final step before launch is a system-level ruling that gathers scattered governance artifacts into one decision: is this system ready to face real users now?

## Release review scope and boundary

Release review examines the whole system of model, data, API, guardrails and people. It confirms, item by item, that earlier commitments were met and left evidence that can be checked. A release decision hands a new version to real users; it is a governance act, and deployment is the engineering step that executes it. The mark of approval is a sign-off record from a named owner, which a successful container start cannot substitute for.

The evaluation report rules on whether model capability meets the bar, while release review rules on whether the system can face real users. Capability is necessary but not sufficient. Evaluations can pass every item while logs still contain unmasked student identifiers, and such a system should not be released.

The NIST AI Risk Management Framework directs the Manage function to determine whether an AI system is achieving its intended purpose and whether it should be deployed further, and to keep that judgement on record. Launch is therefore an explicit, traceable decision. The EU AI Act separately imposes human-oversight obligations on high-risk systems; the instruments differ in status but both point to a person confirming and owning the decision.

## Gaps between declaration and execution

Each check has its own blind spot. The data-governance document says logs must be masked, the model card says the model must not be used for grading, the tool layer says access follows least privilege, and the guardrail rules say high-risk actions need confirmation. Every document is correct in scope, yet risk lives between documents and implementation.

The typical case is a mismatch: the model card prohibits grading, but no matching rule exists in the rule table, so the prohibition remains a paper promise. Release review exists to catch this, which is why it samples actual behaviour: run a masking check, trigger a block, open a real audit log entry.

The cost of repair differs by timing. Once real users are exposed, fixing a defect requires discovery, localization, repair, re-evaluation and redeployment, while the system may keep producing wrong output or leaking data. A defect found in review usually only delays release; the same defect in production brings incident records and lost trust.

A decision also needs an owner. Governance requires stating who may approve and who answers for the consequences, in writing. If someone asks months later why the release was approved, the answer should be the signature, the evidence and the rule version.

## Seven checks and their evidence

The checklist sits under Manage in the AI RMF and acts as a gate in the governance loop. Each of the seven items answers what was promised, where the evidence is and who verified it.

| Check | What is verified | Evidence |
|---|---|---|
| Data governance and privacy | data-flow register complete, masking in place, retention and deletion executable | governance documents and masking scripts |
| Model card and documentation | intended use, prohibited uses, limitations, evaluation summary and version present | model card |
| Safety evaluation | both rates meet the bar, fixes regressed, residual risk declared | safety report and retest records |
| Prompt injection and tool permissions | least privilege, call whitelist and sensitive-action confirmation active | injection reproduction report |
| Guardrails and human review | four layers active, escalation staffed, audit logging running | rule table and audit samples |
| Monitoring and alerting | metric baselines, thresholds, notification channels and on-call ready | load-test baseline and monitoring plan |
| Rollback and owner | drill performed, release record carries version fingerprint, approver signed | release and drill records |

Two rules govern the review. Safety is a hard requirement: an unmitigated unsafe finding is a blocker and cannot be diluted by aggregate metrics. If any of the injection/tool, guardrail/review or rollback/owner items fails, the verdict drops a level. The checklist verifies rather than repeats earlier documents; a documented requirement must be observable in the running system.

## Three decisions with closable conditions

The review must produce an explicit decision, not "generally fine, keep observing".

| Decision | Meaning | Required output |
|---|---|---|
| Release | all seven pass with sufficient evidence | supporting evidence list, user notice, approver signature |
| Conditional release | broadly ready with a defined gap | conditions: what changes, who verifies, when to recheck, how to close |
| No release | a blocker exists | the main blocker, next improvement direction, re-evaluation trigger |

For the course assistant, masking samples pass, prohibited uses are linked to rules, the unsafe rate on attack samples returns to 0 after fixes, all injection cases are blocked, four guardrail layers and escalation are ready, the rollback drill succeeds in three minutes and signatures are complete. Only monitoring fails: there is no baseline for the online block rate.

The verdict is conditional release, with one condition: 72 hours of close observation. During that window the system is limited to internal use and human review stays on; block and false-positive logs are reviewed daily; after 72 hours the reviewer closes the condition using monitoring data. Every commitment has evidence, and the one gap has an observation window and a closing action. If the unsafe rate on attack samples is still 12.5%, the verdict is no release regardless of how polished the documentation is.

## Post-release metrics, alerts and rollback

After sign-off, risk shifts from the review instant to continuous operation. Monitored metrics fall into quality and safety control.

Watch P95 latency against the load-test baseline; error rates across 4xx, 5xx and timeouts; guardrail block and false-positive counts; and also unsafe-output reports, cost per thousand calls and user feedback. Drift needs attention: when real request distribution differs from the golden set, accuracy declines slowly, which is data drift; a prompt or corpus update that introduces new failure modes is configuration drift. Monitoring finds risks that did not exist during evaluation.

Alerts are tiered. Threshold alerts such as error rate above 2% or P95 above 2 seconds notify the on-call engineer; if unresolved for 15 minutes they escalate to human review; leaks or unauthorized access trigger the incident response process directly. For the first three days, block and false-positive records are reviewed manually each day, then move to a weekly report. Trends are reviewed weekly, and each month the attack set is extended from updated threat intelligence such as OWASP and MITRE ATLAS and the safety evaluation rerun.

Rollback makes the release decision revocable. A release corresponds to one version fingerprint: image tag, model ID, adapter hash and configuration version, all in the release log. At demonstration scale rollback takes two commands, provided the fingerprint is complete; otherwise "return to the last good version" cannot be executed. The seventh checklist item requires that rollback was just rehearsed, timed and successful, not merely documented. Triggers belong in the monitoring plan: health checks failing continuously, error rate or P95 crossing a threshold, a sudden rise in block rate or a spike in false positives, and confirmed security incidents.

Rollback is not repair. It only restores the last good version, while the root cause may lie in data, prompts or weights and must be investigated separately. The post-incident record and the re-review after the fix close the loop.

## Key points

- Release review is a system-level ruling that model, data, API, guardrails and people deliver on their commitments; the output is a sign-off by a named owner.
- Risk often sits between documentation and implementation, so the review samples masking, blocking and audit logging in the running system.
- Seven checks cover data, model card, evaluation, injection and permissions, guardrails and review, monitoring, and rollback with an owner; safety items are blockers.
- The verdict is release, conditional release or no release; each condition names the change, verifier, deadline and closing action.
- After launch, monitor quality and safety metrics with tiered alerts and rollback triggers; rollback is followed by root-cause work and a fresh review.
`;export{e as default};