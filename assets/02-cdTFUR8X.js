var e=`---
title: "The DeepEval evaluation loop: metrics, samples, traces and CI gates"
date: 2026-09-03
category: ai-basics
summary: How DeepEval's metrics, test cases, traceability, datasets and CI gate fit together, and the order in which teams should adopt them.
tags: [ai-tooling, deepeval]
keywords: [DeepEval, evaluation metrics, LLMTestCase, traceability, regression dataset, CI gate]
draft: false
---

A score from a single evaluation is not a conclusion. It does not establish whether a version can ship, nor explain the difference from the previous run. Evaluation gains value through repetition: the same criteria over the same samples across versions. DeepEval organizes that repetition into a loop in which metrics provide the ruler, test cases provide the samples, traceability provides process information, datasets preserve reusable assets, and \`deepeval test run\` connects the loop to tests and CI.

## Components of the evaluation loop

Five components have distinct responsibilities and cannot replace one another.

| Capability | Question it answers |
|---|---|
| Metrics | How is quality measured |
| Test cases | How are samples structured |
| Traceability | Which stage produced the deviation |
| Datasets | How are samples reused over time |
| CI/CD gate | How are unacceptable changes kept out of release |

Using only one component leaves evaluation as an ad hoc check. A ruler without samples measures an unstable object; samples without a gate do not affect release; a gate without process information reduces failure to repeated prompt edits. The loop matters because each component has a defined input and output.

## Metrics as a shared ruler

The metrics documentation describes metrics as the ruler. DeepEval ships more than 50 ready-to-use metrics. The range includes general LLM-judged metrics such as G-Eval, deterministic decision-tree metrics such as DAG, and agentic, RAG, multi-turn, MCP and multimodal metrics, along with single-purpose metrics for hallucination, bias, toxicity and JSON correctness.

The value of the library is reduced construction work. Teams need not design a judging prompt for every scenario: RAG faithfulness, multi-turn consistency and agent tool selection each draw on existing metrics. A shared definition also allows results across projects and teams to be compared; otherwise each group maintains its own relevance threshold and aggregated results cannot be interpreted.

Breadth brings choice cost. A single goal often admits several metrics, and the wrong choice is more dangerous than no measurement: the score rises while the property of interest is never assessed. Replacing factuality with fluency, for example, produces a stable-looking regression result that carries no information about correctness.

## Test cases and datasets

The getting-started example uses \`LLMTestCase\` with input, actual_output, expected_output, retrieval_context and metrics fields, and completes the check through \`assert_test(...)\`. The structure turns application quality into version-controlled test data: input, expectation, retrieved context and scoring criteria sit in one object that can be reviewed item by item and diffed change by change. Writing the expected answer in text also exposes vague requirements.

Samples accumulate only after they have a structure. Incidents found in production, manually curated examples, task-level goldens and expected agent trajectories can be stored as a long-lived regression set through \`EvaluationDataset\`, \`Golden\` and \`evals_iterator()\`. Compared with selecting a few samples for each run, this accumulation compounds: a fix for one problem is checked in every later version.

## Traceability for process-level diagnosis

Earlier versions scored final output. The README and framework integration pages now give traceability greater prominence: the OpenAI integration generates LLM spans for calls, the OpenAI Agents integration evaluates full traces and component spans separately, and the LangChain, LangGraph and CrewAI integrations convert runs, nodes, tools and retrievers into spans.

This changes diagnosis. Black-box output tells only that an answer is wrong. With spans, the failure can be attributed to intent classification, tool selection or retrieval that missed the relevant document. The first case leads to repeated prompt rewriting; the second points at a specific component.

Agent workloads need this layer more than others. An agent may take a dozen steps before producing an answer, and scoring only the final output treats every intermediate decision as a black box even though the error usually appears early. Traceability therefore converts attribution from guesswork into localization.

## CI gates and layer boundaries

The getting-started guide and integration pages use \`deepeval test run\` as the main entry point and support pass/fail execution in a terminal or CI pipeline. A report is read by people; a gate is consumed by a process. A failing metric can stop a merge instead of waiting on a page for inspection. When a test turns from passing to failing, the change has affected the behavior under test.

Teams that evaluate only locally struggle to maintain frequency. Whether a run happens depends on individual discipline, and discipline is the first item removed under schedule pressure. A pipeline makes evaluation a condition of merging rather than an optional step, raising frequency from once per release to once per commit.

The boundary is explicit. The metrics documentation directs teams needing a full red-team orchestration framework to DeepTeam, and enterprise observability, monitoring and workspace functions belong to Confident AI. The three layers are standard evaluation in DeepEval, red-team orchestration in DeepTeam and platform capability in Confident AI. Working outside a layer runs, but the mismatch between abstractions raises maintenance cost over time.

## Adoption order and key points

Adoption usually follows the dependencies of the loop: test cases and metrics form a minimal regression set, \`deepeval test run\` enters CI, traceability is added for the frameworks actually used, datasets and goldens are maintained over time, and DeepTeam or Confident AI are considered last.

- Metrics are a ruler; used alone they do not create a process.
- Test cases make samples versionable and datasets make them cumulative, together supporting regression testing.
- Traceability localizes failures to components and matters most for multi-step agents.
- A CI gate decides whether evaluation affects release and is the condition for the loop to work.
- Red-team orchestration and platform features are extensions, not responsibilities of the standard evaluation layer.
`;export{e as default};