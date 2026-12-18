var e=`---
title: AI agents: definition, components, and the autonomy spectrum
date: 2026-09-03
category: ai-basics
summary: A definition of AI agents and their five components, with the autonomy spectrum that separates chatbots from agents.
tags: [ai-agent]
keywords: [AI agent, autonomy spectrum, tool use, context, memory, chatbot]
draft: false
---

An AI agent is a system whose decision core is a model and which plans and acts to complete a goal. The decisive difference from a chatbot is scope of responsibility: a chatbot returns an answer, whereas an agent must establish whether a sequence of actions has moved the task toward completion. This section covers the definition of an agent, its five components, and the autonomy spectrum used to classify system designs.

Understanding agents requires setting aside the view that an agent is simply a more capable model. The model is one decision-making component; persistence, tool scheduling, and state carried between steps are provided by the surrounding system. The same model can behave as a single-turn responder, a fixed workflow, or an open-ended agent depending on how it is orchestrated.

## Definition and boundaries

An AI agent has two defining properties: it executes multiple actions directed at a goal, and it revises its plan after each step according to environmental feedback. The first property separates it from single-turn question answering; the second separates it from an automation script whose steps are fixed in advance. The system acquires genuine capacity to act when both properties depend on external tools.

| Dimension | Chatbot | AI agent |
|---|---|---|
| Core action | Text generation in question-answer form | A loop of planning, acting, observing, and replanning |
| External interaction | Usually no tool calls | Retrieval, computation, file writing, and APIs |
| State | Mostly confined to the current session | Context plus persistent memory |
| Goal | Answer the current question | Complete a multi-step task |
| Failure handling | Rephrase and regenerate | Switch paths, ask for help, or stop |

Separating answering from doing is the starting point for understanding agents. Answering requires only a text relevant to the question; doing requires the system to check the outcome of an action and keep acting when the outcome does not meet the goal. A teaching assistant that explains what a foreign key is belongs to the first category. If it must read a student's progress, retrieve course material, write exercises, and save a file, each step depends on the output of the previous one, and the system enters the second category.

## Five components

A minimal working agent contains five components. When any one is missing, the system collapses into a simpler form.

| Component | Responsibility | Common analogy | Consequence of absence |
|---|---|---|---|
| Model | Understand input, reason, and decide | Brain | Cannot interpret the task |
| Context | Carry system rules, history, and tool results | Workbench | Cannot see the previous result |
| Planning | Decompose the goal into executable steps | Project manager | Executes one step only |
| Tools | Interact with the external environment | Hands | Can only generate text, cannot verify or write |
| Memory | Persist state across steps and sessions | Notes | Starts from zero every round |

The five components are not independent modules arranged side by side; they divide work around the run loop. Context is the workspace the loop reads and writes, planning selects the next step, tools execute it, memory stores intermediate state, and the model re-reads the context before deciding each round. A tool that is scheduled by no loop, constrained by no context, and preserved by no memory remains an unrelated feature.

Three questions test whether a system genuinely uses all five components: what information supports each decision, where action results are written, and how information survives across rounds. When none of these questions can be answered, the system is usually a single-turn call wrapped in an agent interface.

## The autonomy spectrum

No sharp line separates an agent from a chatbot. System forms lie along an autonomy spectrum defined by where decision authority rests.

| Autonomy | Form | Decision authority | Example |
|---|---|---|---|
| Low | Copilot or completion | A human leads; the model suggests | Code completion, translation assistant |
| Medium | Workflow | A human defines the flow; the model executes segments | Automated summarization pipeline |
| High | Agent | The model plans and acts | Autonomous research and report writing |
| Higher | Multi-agent | Several models divide the work | Orchestrator plus specialist roles |

An operational test for position on this spectrum is whether the system can finish the task and stop on its own once human intervention is removed. Systems that can lean toward agent; systems that must wait for external instructions remain copilots or workflows.

| System | Behavior | Position |
|---|---|---|
| Weather query bot | Calls a weather API and returns the result | Single tool call with no multi-step planning; an enhanced chatbot |
| Weekly report generator | Reads version records daily, summarizes, and publishes | Fixed steps but multi-step with external actions; a workflow of medium autonomy |
| Autonomous research agent | Chooses sources, reads, drafts, checks, and revises | Open route and uncertain outcome, requiring stop conditions; high autonomy |

As autonomy rises, permission boundaries, budget caps, and human checkpoints become mandatory rather than optional. Greater decision authority also enlarges the range of possible errors, so guardrails are part of the design. The same base model can land at different points on the spectrum after its orchestration changes, which shows that system design shapes an agent's capability and risk more directly than model selection.

## Common misconceptions

| Misconception | Reality |
|---|---|
| An agent is a smarter model | An agent is a system; the model is one component, and swapping the model does not swap the system |
| An agent must be fully autonomous | Autonomy is a spectrum, and most production systems retain human approval at key steps |
| An agent must be multi-turn | Multi-turn conversation is one source of context; the core is the action loop |
| A system without tools is still an agent | A pure chat system takes no external action and is closer to a chatbot; pure reasoning tasks are the exception |

Returning to the teaching assistant example: a system that only answers course questions is a chatbot. Once it reads student progress, uses that information to set the depth of explanation, and writes the result to a file, it has tool actions and result-driven planning, which places it in agent territory. The distinction rests on whether the system executes multiple actions to complete a goal and whether the results of those actions feed the next decision.

## Key points

- An agent is a system whose decision component is a model; its core features are goal-directed multi-step action and feedback-driven plan revision.
- The five components are model, context, planning, tools, and memory, and they cooperate through the run loop rather than forming a flat stack.
- The autonomy spectrum runs from copilot and workflow to agent and multi-agent, classified by where decision authority rests.
- Rising autonomy widens the impact of errors, so permission boundaries, budget caps, and human checkpoints must be designed alongside it.
- Differences in system design shape the form and capability of an agent more directly than differences in model selection.
`;export{e as default};