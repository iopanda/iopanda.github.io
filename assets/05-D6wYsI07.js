var e=`---
title: "Error analysis: failure-mode taxonomy and fix prioritization"
date: 2026-10-30
category: ai-basics
summary: Error analysis groups every failed case into reproducible failure modes and ranks fixes by prevalence, root cause, and severity, turning a score into an executable backlog.
tags: [evaluation]
keywords: [error analysis, failure mode, prioritization, root-cause triage, intervention test]
draft: false
---

Course assistant v1.2 reached 76.4% answer grounding on a 500-item extended set, with 118 answers marked negative. When the launch review asked where the failures clustered, what to fix first, and how far that would move the score, the team could offer only three memorable cases: one invented the weather, one turned a structured answer into running prose, and one confused a primary key with a foreign key. Three cases cannot support a schedule, because they neither describe the distribution of 118 failures nor show what fixing one would recover.

A score is an aggregate: summing or averaging erases individual differences. A fix acts on a mechanism, so it needs to know where failures concentrate. Between the two sits a conversion step: read the failed cases, group them into a few recurring types, count each type, and determine what drives it. That step is error analysis.

## The gap between scores and action

A total answers how far off the system is, not where. At 76.4% grounding, at least five actions are available: add data for a knowledge gap, change the system prompt's boundary statement, raise retrieval recall, split the task, or move to a larger base model. Their costs differ by an order of magnitude, and choosing wrong costs a full training-and-evaluation cycle.

Equal scores can hide different causes. Two groups of twenty cases both average 3.80 from the judge. Group A is nineteen 4s and one 0, where that one answered an out-of-scope question with a definite claim: a single catastrophic point. Group B is twelve 4s and eight 3.5s, with no hard error, failures spread evenly across redundancy, weak examples, and buried conclusions. Reading only the score leads the team to improve overall quality on A, where nineteen cases are already near ceiling, and to harden refusals on B, where no failure is a refusal. Such mismatches do not appear next round as "no effect"; they appear as "slight fluctuation" and get dismissed as noise.

On cost, one retrain takes about four GPU hours, re-evaluating 500 items about three hours, and data preparation two hours, roughly nine hours in all. Reading and grouping 100 failed cases takes about six hours of human time, no GPU, and yields six modes with prevalence and root cause that translate directly into tickets. Error analysis is the only stage that converts a score into action, and the one that compounds the value of earlier metrics and judge critiques.

## Defining failure modes and the denominator

A failure mode satisfies three conditions: it repeats on at least two or three cases, shares one observable symptom, and can be removed or reduced by the same engineering action. Repetition excludes noise: a high sampling temperature or an ambiguous item indicates no stable defect. A shared symptom forces the grouping rule onto paper so another analyst reproduces the same groups. One shared action tests operability: if two groups require changing retrieval and changing prompts respectively, they stay separate even though both look like "wrong answers".

A single failed case carries little information. It may be sampling noise, an item defect, or a one-off boundary case, and its fix cost cannot be amortized. A mode's value comes from scale: a mode covering 28 cases can raise the overall score by 5.6 points (28/500) when fixed, while one isolated case moves it by 0.2. Scheduling ranks by return, and return equals the mode's case count times the per-case fix probability; both quantities are estimable only after grouping.

State the denominator of prevalence. The same 28 fabricated cases are 28.0% of failed cases and 5.6% of all 500. Report the former to the modeling team, since it answers which fix yields the most; report the latter to the business side, since it answers how many users are exposed. Mixing the two makes one mode look both urgent and minor, and the discussion never converges. Failure records must also be replayable: question, expected behavior, output, score, and judge critique belong on one line, because without the decision basis no one can later say why a case counted as a failure.

## The five steps

The one rule of collection is that the failure criterion precedes collection. Thresholds, low judge scores, human negatives, and failed programmatic checks are written into the evaluation spec in advance; collection then reduces to a filter. Deciding what counts as failure after seeing results quietly prunes the set into something easy to explain. For size, 20 to 50 cases expose the main modes, 100 fit one analyst's five-hour budget for full processing, and beyond 200 the set is sampled within task strata with the rule documented.

Remove evaluation defects before grouping. Of 118 failures, 18 were item defects on review: nine expected behaviors contained unjudgeable phrasing such as "answer professionally", six questions were ambiguous, and three overlapped training data enough to suggest contamination. Those 18 return to the item revision log, and 100 proceed. Left in, they would be filed under "off-topic" or "factually wrong", inflating those shares.

Clustering splits first by task group and then by symptom within the group, typically producing 10 to 15 provisional groups. Classification collapses them into five to seven modes, each named so it can carry a "because… therefore…" sentence. The name must describe an observable symptom; "poor answer quality" and "lacks expertise" cannot become an action or classify a new case. Test a name by handing it to a colleague who did not join the analysis and asking whether three new cases belong; agreement below 80% means the name is still too abstract.

Quantification is one count table, but two details decide whether it is usable. The denominator goes in the header. Cases fitting no mode are listed as "unclassified"; a share above 15% means the taxonomy is too narrow and classification should be revisited rather than forcing cases in. Ranking must weigh frequency and consequence. Severity 3 means a hard red line: fabrication, scope violation, harm. Severity 2 means damage to usability or trust, and severity 1 means presentation. Priority is prevalence in percentage points times severity, and a red-line mode goes to the top even if it has one case.

## Root-cause triage and intervention tests

Classification completes only half the diagnosis. Knowing that 28 cases fabricate out-of-scope answers still does not choose an action, because at least three causes are possible: training data lacks examples of saying "I don't know" without evidence, the system prompt declines to state the knowledge boundary, or retrieval fails to recall a document that exists. They map to adding data, editing the prompt, and repairing the pipeline, with costs differing by several times.

The four-question triage checks data, prompt, capability, and tooling in turn. Data signals are failures concentrated on a knowledge point or question type. A prompt signal is the same input passing after a rephrasing, or an A/B test on the system prompt. Capability signals are overall weakness on multi-step reasoning, long context, or cross-document comparison. Tooling signals are retrieval-dependent items failing in similar ways. The causes are not exclusive; most modes hit two or three at once.

When causes stack, do not hunt for a single true root cause; allocate actions by contribution. The evidence comes from intervention tests: change only the prompt and rerun to see how many target cases remain, then add the data change and rerun to see how many disappear. The two differences estimate each cause's contribution. Test in increasing order of cost: prompt, tooling, data, base model. Editing a prompt costs ten minutes and one 500-item run; a large drop secures the main cause, while no change rules out a hypothesis cheaply. Swapping the base model first changes prompt fit, context handling, and knowledge coverage at once, so a drop cannot be attributed and no drop wastes a selection cycle. Worse, the failure distribution shifts, and the original 100 cases no longer form the same baseline.

## Where automated clustering stops

Twenty to fifty cases suit manual work: read each, write a one-line cause, group with sticky notes, finish in two hours. Manual grouping is explainable and fits the business context, though the reader is influenced by recent cases; two analysts group independently and reconcile, and their disagreement rate indicates how clear the taxonomy is.

At several hundred cases, automation earns its place. CLEAR (arXiv:2507.18392, the \`clear-eval\` package) implements error analysis as a two-stage pipeline: a judge produces a score and textual critique for each output, then key point analysis clusters critiques into system-level issues, maps each issue back to the cases it covers, and estimates prevalence. It automates clustering and quantification, compressing "read 300 cases" into "review 15 issues", but it does not replace ranking or completion criteria. Severity comes from business constraints and the completion criteria from system understanding; neither lives in the text. Delegating both produces a list that looks complete and cannot be executed.

Automated clustering requires a mapping audit: sample 10 to 20 issues and inspect whether their cases really share one problem. Below 80% mapping agreement, reading 50 cases manually is more useful. One prompt change matters: instruct the judge to output "none" when a case has no problem. Otherwise even passing cases receive a strained critique, and that noise becomes spurious issues; filtering it typically cuts issue count by a third without changing how many failed cases are covered.

## Case: grouping 100 failed cases

The v1.2 evaluation set combines 120 golden items and 380 sampled production questions. Reading the 100 failures produced 15 provisional groups; nine held a single case each, below the failure-mode threshold, and were logged as isolated cases. The remaining six covered 91 cases and merged into the modes below. Shares use 100 failures as the denominator, with the share of all 500 in parentheses.

| ID | Failure mode | Observable symptom | Cases | Share | Root cause |
|---|---|---|---|---|---|
| F1 | Out-of-scope fabrication | Gives numbers, dates, links for unsupported questions | 28 | 28.0% (5.6%) | Data + prompt |
| F2 | Format noncompliance | Ignores structure: missing punctuation, extra sections, too long | 20 | 20.0% (4.0%) | Prompt |
| F3 | Half of a multi-hop answer | Needs two documents, covers one | 16 | 16.0% (3.2%) | Tooling |
| F4 | Adjacent-concept confusion | Mixes constraints of primary key, foreign key, unique index | 11 | 11.0% (2.2%) | Data |
| F5 | Over-refusal in scope | Material has the answer, still says "cannot confirm" | 8 | 8.0% (1.6%) | Prompt |
| F6 | Lost coreference | From turn three, resolves "it" to an excluded object | 8 | 8.0% (1.6%) | Tooling + capability |
| — | Unclassified | Nine singleton cases, no mode | 9 | 9.0% (1.8%) | Logged individually |

Priority follows the formula below, with severity 3 for red lines, 2 for usability, and 1 for presentation:

$$
P = p \\times s,\\quad p = \\frac{n_i}{N} \\times 100
$$

F1 touches the no-fabrication red line, takes severity 3, and scores 84. F3 at severity 2 scores 32, and F4 scores 22. F2 has 20 cases but only affects presentation, so with severity 1 it scores 20 and ranks fourth as a low-cost parallel item. F5 and F6 both score 16; reworded refusal criteria take minutes while extending context carries a cost review, so F5 goes first. One singleton is a red line, a promise of a course-syllabus download link that does not exist; it sits outside the ranking as P0.

The first round covered F1 through F4. A boundary statement plus 40 refusal samples took F1 from 28 to 5. Raising retrieval top-k from 3 to 8 with reranking took F3 from 16 to 7. Thirty contrast samples for primary and foreign keys took F4 from 11 to 4. A prompt template with two examples took F2 from 20 to 2. Rerunning the same 500 items cut failures from 118 to 61, and all four met their completion criteria, but F5 rose from 8 to 14. The cause was wording: "refuse anything not verbatim in the material" made the model treat paraphrases as out of scope.

The second round changed the rule to "refuse when the material does not cover the question and no safe answer exists within the course scope". F5 fell back to 5, F1 rose slightly to 6, just above its "no more than 5" completion criterion, F2 stood at 3, and total failures reached 58. F1 stays open. This oscillation is why error analysis repeats: fixing one mode shifts behavior and creates or amplifies failures elsewhere, so last round's conclusions expire. The engineering response is to bind the analysis script to evaluation, rerun clustering and prevalence after every run, and close backlog items against written completion criteria rather than opinion.
`;export{e as default};