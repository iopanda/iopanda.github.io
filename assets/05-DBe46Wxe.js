var e=`---
title: DeepEval as an evaluation engine: five organizational cases
date: 2026-09-03
category: ai-basics
summary: Official case studies and engineering blogs show how RLDatix, Finom, Humach, Cybozu and INTEC use DeepEval as an evaluation engine.
tags: [ai-tooling, deepeval]
keywords: [DeepEval, Confident AI, LLM evaluation, enterprise adoption, LLM-as-a-Judge]
draft: false
---

DeepEval's named customer stories are sparser than those on tool homepages such as Langfuse. The difference does not establish adoption levels; it reflects where the evidence sits: Confident AI case studies that name DeepEval as the open-source foundation, and engineering blogs recording a team's own pilot. The two kinds of material carry different weight.

## Two kinds of evidence

A vendor case study supplies outcome numbers and an organization-level story: who adopted, how much shorter the cycle, which costs were saved. It has a commercial motive, but its facts can be checked. An engineering blog supplies the other side: what a team validated and which questions remain open. The first shows that a product can be justified; the second whether it can be used in a real process. Three of the five organizations come from official case studies; two from engineering blogs.

## Platform-level adoption: RLDatix

RLDatix operates in high-risk healthcare software. Its products reach the NHS and medical organizations worldwide, so AI features can affect patient care and compliance workflows, not only user experience. The organizational difficulty was that several teams built AI in parallel, each maintaining its own evaluation stack without a shared standard.

The approach treated Confident AI and DeepEval as platform-level infrastructure instead of letting every product team keep assembling its own test setup. Engineering teams connected through SDK and CI workflows, while product managers and domain experts participated in evaluation and labelling through the shared platform.

The published material reports results on two levels. Enterprise-wide evals were unified, with time to production at three weeks with Confident AI against three months without it. Organizationally, AI quality, trust and safety moved from team-level practice to shared infrastructure. The value lies beyond a set of tests: it becomes the open-source foundation for a common quality standard.

## Cross-role evaluation chains: Finom and Humach

Finom's agents perform real financial actions, including issuing cards, setting limits and accounting tasks. Such scenarios cannot rely on vibe checks; when prompt, dataset and eval improvements rest only on engineers, iteration slows. Finom placed product managers, data scientists and engineers on one evaluation chain: engineers used DeepEval's SDK, pytest and CI, while the product side managed evals, datasets and multi-turn simulations on the platform.

Published figures include a reduction of improvement cycles from ten days to three hours, a 27-fold increase in iteration speed, projected savings above €250K, and more than 60 hours saved per week. The measurement basis for the first two figures is not unified in the case page, so citations should return to the original material. Multi-turn evaluation can be aggregated in a general form:

$$
\\bar{s} = \\frac{1}{T}\\sum_{t=1}^{T} s_t
$$

Here $T$ is the number of turns and $s_t$ is the score of turn $t$. Evaluation no longer exists only as a local test library; it becomes the engine underneath the product iteration loop.

Humach faces a different problem. It provides enterprise voice AI agents; published customers include McDonald's, Visa and Amazon. The setting involves multi-turn complexity, enterprise compliance and governance, and an evaluation process spanning engineering, QA, AI Whisperers and PMs. Humach centralized annotation, evaluation and multi-turn simulations in one place, giving engineers a standardized evaluation engine and non-technical roles a shared quality standard. Published results include a 200% improvement in speed to market, more than $100K in engineering costs saved, more than 20 annotators enabled, and more than three workflows centralized. The ecosystem is not limited to text Q&A.

## Pilot and methodology validation: Cybozu and INTEC

Cybozu's article appeared on Zenn under \`CYBOZU SUMMER BLOG FES '25\`. It describes a continuing pilot using DeepEval for LLM-as-a-Judge. The pain points are representative: prompt tuning is hard to validate as a quality gain; switching models carries regression risk; new AI features need a firmer quality judgement before launch; and the team wants more developers to take on AI feature work later.

The pilot tests whether scores are trustworthy, whether metrics are sensitive to quality changes, and whether learning cost and developer efficiency are acceptable. The article concludes that at pilot level DeepEval showed no major problems in reliability, validity or sensitivity, with a low barrier inside a Python/pytest workflow. Such pilots establish whether a framework can become a shared baseline before scaling.

INTEC took the methodology route. A Qiita article credited to 株式会社インテック introduced DeepEval and G-Eval and described the use of LLM evaluation metrics from an enterprise engineering perspective. Its framing is that LLM output is difficult to assess with traditional string-consistency methods, so metrics closer to semantics and human judgement are required. The cost is judge-model calls plus learning a new method; the return is moving toward LLM-based evaluation closer to business quality. Its public conclusion is methodological: DeepEval and G-Eval are a route worth trying, with the architecture and boundaries laid out.

## Shared structure and role definition

The five organizations span healthcare and GRC, fintech agents, enterprise voice AI, enterprise software engineering, and data and AI teams. All were embedding AI in real products rather than running prompt experiments. All cared first about whether evaluation could enter the engineering workflow. In all five, DeepEval appears in repositories, CI and platform standards as an evaluation engine rather than a standalone front-end product. And the higher the risk, collaboration intensity and rate of change, the more that engine matters.

| Organization | Role DeepEval plays |
|---|---|
| RLDatix | open-source foundation for an enterprise AI quality standard |
| Finom | evaluation engine for a financial agent system |
| Humach | base for voice AI governance and multi-turn evaluation |
| Cybozu | baseline for an AI feature evaluation pilot |
| INTEC | tool for engineering semantic evaluation methods |

Publicly, the more frequent name is Confident AI or their own platform. The front end can be replaced; an unreliable engine leaves the quality process without a basis. What matters is not the name but the position.
`;export{e as default};