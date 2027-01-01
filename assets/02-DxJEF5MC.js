var e=`---
title: The rise of LLM agents: three generations and three enabling conditions
date: 2026-09-03
category: ai-basics
summary: Three generations of agents and how general reasoning, function calling, and long context windows enabled LLM agents after 2023.
tags: [ai-agent]
keywords: [LLM agent, function calling, context window, ReAct, chain of thought, knowledge acquisition bottleneck]
draft: false
---

"Agent" is not a term coined in 2023. SOAR was simulating general problem solving with production rules in 1987, BDI was modelling rational action with beliefs, desires, and intentions by 1995, and AlphaGo defeated a human professional in 2016. These systems demonstrated a degree of autonomy, yet none became a software form that ordinary users could build. Explaining why agents stayed in laboratories until 2023 and then moved rapidly into products is the subject of this section.

The answer lies in a change in the foundations. Three lines of evidence are relevant: the three generations of agent systems, the specific capability contributed by each of three enabling conditions, and the point at which those conditions converged around 2023. The central conclusion is that 2023 did not invent agents. General reasoning, a tool-calling protocol, and sufficiently large context windows matured in the same period, and public reach plus falling cost amplified the effect.

## Three generations

| Era | Representative systems | Source of decisions | Planning method | Obstacle to adoption |
|---|---|---|---|---|
| Classic agents (from the 1980s) | SOAR (1987), BDI (1995) | Symbolic rules written by experts | State machines and intention reasoning, logically rigorous | Knowledge acquisition bottleneck: rules encoded one by one and rebuilt for each domain |
| Reinforcement learning agents (2010s) | DQN (2015), AlphaGo (2016) | Interaction with an environment, learning policies by trial and error | Implicit policy specialized to one environment | One training run per task, with a simulator and reward design required |
| LLM agents (from 2022) | ReAct, the ChatGPT ecosystem, AutoGPT | A pretrained language model | Reasoning, decomposition, and revision in natural language | The required foundations matured around 2023 |

Classic agents investigated planning in depth, but knowledge had to be encoded rule by rule, which trapped them in the knowledge acquisition bottleneck of expert systems. Reinforcement learning agents changed the source of knowledge. AlphaGo in 2016 first learned from human game records under supervised learning and then improved through self-play reinforcement learning; AlphaGo Zero, which relied entirely on self-play without human game records, appeared in 2017. This route still required a separate environment and reward design for each skill, and changing the task usually meant retraining.

LLM agents replaced the source of decisions with a pretrained language model that acts as a general reasoning component. The ReAct paper of October 2022 showed that interleaving reasoning with action outperformed reasoning-only or action-only methods on some tasks. ChatGPT brought general reasoning to a public interface in November 2022, and AutoGPT and BabyAGI demonstrated in spring 2023 how a model could decompose a task and call tools repeatedly. The difference among the three generations lies in the source of decisions: hand-written rules, single-task training, and general pretraining. The marginal cost of building an agent fell at each step.

## Three enabling conditions

Translated into engineering terms, the question of why 2023 was the turning point resolves to a single statement: the three conditions an agent requires arrived at roughly the same time.

| Condition | Sign of maturity | Capability added |
|---|---|---|
| General reasoning | Few-shot learning and chain-of-thought prompting proved effective from GPT-3 onward; ChatGPT brought this to the public in November 2022 | Planning and self-correction no longer depended on task-specific rules or retraining |
| Function calling | OpenAI released structured function calling on 13 June 2023 and other vendors followed; Anthropic introduced the Model Context Protocol (MCP) in November 2024 | Tool invocation shifted from prompt-and-regex parsing to structured model output |
| Context window | About 2K (GPT-3, 2020), then 16K (June 2023), 128K (GPT-4 Turbo, November 2023), and 200K or 1M (Claude 3 and Gemini 1.5, 2024) | System rules, history, and tool results could coexist within one task |

Each condition serves a different role. General reasoning is the decision component; without it, planning must be fixed in advance and the system falls back into the knowledge acquisition bottleneck. Function calling is the execution component; without a reliable protocol, every tool needs its own parser and productization stalls. The context window is the workspace; when it is too small, an agent executing step two cannot revisit the result of step one, and the loop cannot be sustained.

## Key milestones around 2023

From October to November 2022, the ReAct paper supplied a method for interleaving reasoning and action, and ChatGPT launched; UBS estimated that ChatGPT reached one hundred million monthly active users about two months after launch, bringing general reasoning from papers into ordinary chat interfaces.

The period from January to March 2023 was a research warm-up. Toolformer taught models to use tools through self-supervision, and HuggingGPT framed a large model as a scheduling hub. Products had not yet reached a broad audience, but the research path was laid out.

From March to April 2023, GPT-4 launched with 8K and 32K context variants; AutoGPT and BabyAGI were open-sourced and reached the GitHub trending list within weeks; the LangChain ecosystem grew during the same period.

On 13 June 2023, OpenAI released function calling together with a 16K context model, allowing models to emit function names and arguments according to a JSON schema. Many developers treat this date as the point at which tool invocation changed from informal parsing to an official capability.

In November 2023, GPT-4 Turbo extended the context window to 128K, and GPTs plus the Assistants API opened custom agents to ordinary users. From 2024 onward, Claude 3 offered a 200K context and Gemini 1.5 offered a 1M context; products such as Devin and Computer Use allowed agents to operate a computer; Anthropic introduced MCP in November 2024 and multiple vendors gradually adopted it; survey literature multiplied, and LLM agents became a distinct research direction.

The three conditions answered whether an agent could run at all. Two amplifiers determined whether it could reach users and be afforded. ChatGPT turned the model's reasoning ability into common knowledge and activated demand. API prices for major models were cut several times within a year, moving token costs from a laboratory budget to a product budget and making multi-step systems such as AutoGPT economically viable.

## Differences from classic agents

| Dimension | Classic agent | LLM agent |
|---|---|---|
| Planning | Hand-written state machine or formal intention reasoning | Alternation of reasoning, action, and observation in natural language |
| Knowledge source | Encoded item by item by experts | World knowledge from pretraining |
| Cost of a new domain | Rewrite the rule base, months to years | Edit prompts and tools, minutes to days |
| Tool integration | Deeply customized and coupled to reasoning logic | Declarative function name plus JSON schema |
| Failure mode | Rigid or erroring outside the rules, but predictable | Fluent yet prone to hallucination and drift, with uncertainty intrinsic to the model |
| Role | A precise mechanical executor | A general improviser |

The deepest difference is where intelligence resides. In a classic agent, intelligence is written into the program, so changing one behaviour requires changing code. In an LLM agent, intelligence resides in prompts and model weights, so one sentence can change behaviour. This also explains the sources of autonomy. The high autonomy of a classic agent rests on complete rules, and its risk comes from rules that were never written; the high autonomy of an LLM agent rests on language understanding, and its risk comes from misunderstanding and hallucination.

## Limits and a test for judgment

Popularity is not capability. Agent demonstrations multiplied after 2023, but hallucination, uncontrolled behaviour, and cost are new failure modes introduced by language models. Enabling conditions determine whether a system can run, not whether its output can be trusted.

Classic agents have not disappeared. In settings that demand determinism, verifiability, and accountability, state machines remain more reliable than natural language, and the planning and intention modelling ideas of classic agents are inherited by LLM agents.

Nor does a complete set of enabling conditions guarantee success. Permission boundaries, evaluation systems, and human checkpoints still have to be supplied. Mature conditions are necessary, not sufficient.

A practical test runs backward: why was a given task not implemented as an agent before 2023? If no missing condition can be named, the demand itself may be unfounded. If one can be named, the next questions are whether that condition has matured and whether the hallucination, cost, and safety risks it introduces are manageable.

## Key points

- Agent systems evolved through hand-written rule-based agents, single-task reinforcement learning agents, and LLM agents built on general pretraining; the difference lies in the source of decisions.
- General reasoning, function calling, and context windows supply the decision, execution, and workspace capabilities respectively.
- 2023 was not the year agents were invented; it was when three enabling conditions crossed the reach and cost curves.
- Classic agents store intelligence in programs, while LLM agents store it in prompts and weights, which changes the sources of risk.
- Enabling conditions and public attention show that a system can run; trustworthiness still depends on guardrails, evaluation, and human checkpoints.
`;export{e as default};