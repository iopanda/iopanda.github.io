var e=`---
title: Organisational adoption of Ragas: SIOS, HIBARI, ARISE analytics, Hakky and KDDI Agile
date: 2026-09-03
category: ai-basics
summary: Five public engineering accounts from Japanese teams show why Ragas was adopted, how it was integrated and which quality problems followed.
tags: [ai-tooling, ragas]
keywords: [Ragas, RAG evaluation, LLM-as-a-judge, proof of concept to production, knowledge QA]
draft: false
---

A vendor's customer page is edited and curated. It can show which organisations use a tool, but it rarely records the friction of integration and the problems that follow. Engineering write-ups published by the adopting teams are more useful evidence: they usually include project context, failure points and cost judgements. Ragas has no single complete public customer-case page; the available evidence comes mainly from Japanese engineering blogs, technical handbooks and organisational publications. The sources vary in format, yet they describe the same action: a team already running RAG needs to turn quality judgement into something discussable and reproducible.

## Case selection criteria

Integration support and real adoption are different levels. A framework appearing in an ecosystem integration list proves only that an interface exists. An organisation counts as an adoption case when it has used, evaluated and made trade-offs in its own project, proof of concept or product development. The five cases below rely on public engineering blogs, technical handbooks and organisational content. Because the sample is concentrated in the Japanese technical community, teams willing to publish are more visible, and the sample cannot support claims about overall adoption rates.

## Minimal integration and metric credibility

SIOS Technology kept its integration minimal. Its technical laboratory published an account that deliberately bounded the scope, describing a RAG system that worked while its accuracy remained unknown, and noting that the documentation density of Ragas formed an entry barrier. The integration stayed small, evaluation ran with Azure OpenAI Service, and the analysis concentrated on input structure, metric meaning and result interpretation rather than covering every metric at once. The cost was preparing evaluation inputs and calling a model; the return was a move from subjective judgement to a minimal quantified baseline.

HIBARI's article sits one stage later. The author had used Ragas in a RAG project and then questioned whether the scores were trustworthy. Using self-built multi-category evaluation data, the team compared faithfulness, answer relevancy, context precision and answer correctness against a separate LLM-as-a-judge method. This stage costs more: a systematic comparison set must be built, and inconsistencies in implementation and validation must be handled. The return is an explicit understanding of each metric's credible boundary. For a team already shipping RAG, the question has shifted from whether to evaluate to whether a score can support decisions.

## Quality measurement in customer support

ARISE analytics published from the middle of a customer-support AI agent project. The author owned accuracy improvement for the RAG component, and the article draws on introducing Ragas into that project. It stresses a premise that is easy to miss: adding retrieval does not make a system high quality. Retrieved information may mismatch the question, or the model may mishandle it, and the answer becomes unreliable. In customer support, such answers become trust problems and can extend to legal and ethical exposure.

Evaluation there runs along two axes, retrieval and generation, moving answer reliability from subjective impression toward technical assessment. The cost is embedding evaluation into a business agent and its RAG pipeline; the benefit is an identifiable break point in the quality chain. Enterprise knowledge assistants and support AI both require explainable quality, and this layer addresses that requirement.

## Methodology and production verification

Hakky Handbook's article takes the form of an introduction with implementation examples, placed inside a systematic body of RAG construction and evaluation material. It states that RAG performance is difficult to measure accurately and that a dedicated tool is needed to quantify different metrics. The article uses Ragas to explain the question, context, answer and ground truth input structure, then walks through metrics and implementation on both the retrieval and generation side. For a consulting and delivery company, the value lies in a method library for client projects rather than a single run's score; the cost is building standardised inputs and evaluation data.

KDDI Agile Development Center's signed article takes AWS Bedrock and Ragas as its subject and discusses quality when RAG moves from proof of concept into production. Once the proof of concept works, a central difficulty is whether generated output meets user requirements and how that quality is verified continuously. The practice combines Amazon Bedrock, LangChain and Ragas into an evaluation pipeline and emphasizes metrics-driven development, test data generation and runtime monitoring. Maintaining the RAG pipeline, evaluation data and model calls together adds continuing cost, and the return is that quality verification becomes a fixed production step rather than a one-off check before launch.

## Shared characteristics and implications

The five organisations differ considerably: a product development company, a consulting and data services firm, an enterprise technical team, an engineering media and knowledge platform, and organisations working on support and knowledge AI. Their common ground lies in application form and motivation. All handle knowledge-QA, RAG or support applications. All move from a working system toward measurable quality. All use Ragas as a specialised instrument for judging retrieval and generation. And in each case the immediate question after adoption is how to make evaluation more reliable and more continuous.

| Organisation | Role of Ragas |
|---|---|
| SIOS Technology | minimal viable starting point for RAG evaluation |
| HIBARI | specialised evaluation layer validated against LLM-as-a-judge |
| ARISE analytics | quality measurement layer for support and business RAG |
| Hakky | methodology tool for client-facing projects |
| KDDI Agile | RAG quality verification layer from proof of concept to production |

The word platform never appears in the right-hand column. No team used Ragas as a complete LLMOps platform. It was embedded in a larger engineering, platform or business system and owned the retrieval and generation quality chain. This pattern matches its core capability: Ragas decomposes RAG quality problems and produces comparable metrics, rather than covering everything from data ingestion to runtime monitoring. The organisational signal is that the tool entered real quality verification, not that it replaced an existing platform.
`;export{e as default};