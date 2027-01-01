var e=`---
title: Agent types, autonomy tiers, and ecosystem selection
date: 2026-09-03
category: ai-basics
summary: A two-axis agent taxonomy (autonomy and use case), the ecosystem's orchestration and tool-protocol layers, and a selection method driven by route fixedness and error cost.
tags: [ai-agent, agent-ecosystem]
keywords: [autonomy, workflow, multi-agent systems, orchestration framework, MCP, human approval]
draft: false
---

From an engineering perspective, agents can be placed along two dimensions: autonomy and use case. The same task run at different autonomy levels differs materially in cost, controllability and the cost of a wrong step. This section describes four autonomy tiers and four use cases, explains the division of labour between orchestration frameworks and tool-connection protocols, and derives a selection rule from route fixedness and the cost of an error.

## Two independent dimensions

Autonomy answers who decides: whether each step is written into code in advance or judged by the model on the spot. That dimension sets the shape of the system, where control sits and the cost of error. Use case answers which tools and permissions the system needs: code, data analysis, a browser or customer support. That dimension sets the toolbox, the data domain and the permission boundary.

The dimensions are independent. Within coding, both completion-style Copilot (low autonomy) and an autonomous agent that fixes defects (high autonomy) exist. Collapsing the two into one high-versus-low ranking makes selection impossible.

## Four autonomy tiers

| Tier | Decision maker | Loop | Typical form | Teaching assistant example |
|---|---|---|---|---|
| Single tool call | The model decides whether to call and calls once | None | Function-calling question answering | Look up Zhang San's score |
| Workflow | Code or a human plans the steps in advance | Steps fixed; the model fills fragments | RAG pipeline, evaluation pipeline | Retrieve material, then generate an outline |
| Autonomous agent | The model plans and loops until completion | Full ReAct loop | Hand-written loop, research agent | Research a chapter, write the handout, self-check |
| Multi-agent | Several roles divide work and message each other | Several loops in parallel | Orchestrator plus specialist team | Question-writing agent plus question-reviewing agent |

A single tool call inserts one call between question and answer, with the model deciding whether to call and which tool to use. The system is stateless and predictable, an error affects only the current answer, and this is the direct application of function calling as well as the smallest form of an agent.

A workflow writes steps, branches and execution order into code in advance, and the model generates content only where it is asked, such as a summary or a set of questions. Steps that can be implemented deterministically should stay in code, which buys debuggability, lower cost and stable behaviour.

An autonomous agent suits tasks whose steps cannot be enumerated in advance. The model plans, acts and observes, looping until the task is complete. It is flexible, and it also exhibits goal drift, excessive token consumption and non-convergence; the three model limits discussed earlier are amplified here.

A multi-agent system gives several agents, with human roles possibly included, their own roles and tools and lets them collaborate through messages. It suits large tasks that a single agent cannot finish, at the price of communication overhead, cross-role error propagation and blurred accountability.

The engineering recommendation is to choose the lowest tier that satisfies the requirement and to add complexity only when necessary. Anthropic's Building effective agents similarly recommends starting with the simplest solution and adding complexity as needed; each step up in autonomy calls for another layer of guardrail and control.

## Four use cases

| Use case | Core tools | Typical form | Typical guardrail |
|---|---|---|---|
| Coding agent | File access, test execution, git, terminal | From completion to autonomous coding | Read-only access, human merge on pull requests |
| Data analysis agent | Python execution, SQL, plotting libraries | Code-interpreter form | Sandboxed execution, no outbound network |
| Browser agent | Page clicks, form filling, content scraping | Browser automation and computer-use products | Second confirmation on sensitive actions |
| Support and knowledge agent | Knowledge retrieval, ticket and messaging APIs | Support bots and the course assistant | Reply templates, escalation to a human |

All four share the same ReAct loop; the differences concentrate in toolset and context material. Data analysis adds an execution sandbox, browsing adds page-operation tools, and support adds knowledge retrieval and messaging interfaces. Use case determines which tools to connect and how much permission to grant; autonomy determines where a human confirms. The two decisions are independent and both need to be explicit in the design.

The course assistant belongs to support and knowledge, with material retrieval, student progress lookup and handout generation as its tools. A system that writes grades into the registrar should have its permissions and autonomy assessed separately, because a write changes external state and carries a higher cost of error than a read-only query.

## Frameworks and protocols in the ecosystem

| Project | Position | Core mechanism | When to consider it |
|---|---|---|---|
| LangGraph | Low-level orchestration framework from the LangChain team | Describes loops as nodes and conditional edges; supports state persistence, streaming and human approval (interrupt) | Production loops that need control and resumable checkpoints |
| AutoGen | Multi-agent framework open-sourced by Microsoft Research in 2023 | Builds multi-role conversation systems through AgentChat; AutoGen Studio provides no-code prototypes | Understanding multi-agent framework design; new projects should evaluate Microsoft Agent Framework |
| Function calling | Model interface protocol | The model declares which function to call, and the host executes it and returns the result | The foundation of single-step tool calls |
| MCP | Open standard for tool connections | A unified protocol between hosts and tool servers covering discovery, invocation and authentication | When tools must be reused across agents or clients |

AutoGen's position changed after 2025: the project is in maintenance mode and community-managed, and Microsoft has combined the work of Semantic Kernel and AutoGen into Microsoft Agent Framework as their successor, recommending it for new projects. AutoGen remains useful for understanding multi-agent framework design.

The MCP timeline is as follows: Anthropic open-sourced MCP in November 2024; OpenAI adopted it in March 2025; Google followed in April 2025; in December 2025, MCP was donated to the Linux Foundation's Agentic AI Foundation (AAIF), where it is governed alongside projects such as goose and AGENTS.md. MCP has become a widely adopted open protocol for tool connection, but agent-to-agent protocols such as Agent2Agent (A2A) continue to develop in parallel, and there is no single answer for tool integration.

The division of labour can be summarised as follows: LangGraph handles the internal loop of one agent, AutoGen handles collaboration among multiple agents, and MCP handles the connection between an agent and its tools. Tool protocols (function calling and MCP) and orchestration frameworks (LangGraph and AutoGen) form two layers. The main line through all of them remains the hand-written loop: frameworks engineer state, retries, checkpoints and human approval, while the loop skeleton itself does not change.

## Selection rules and common misreadings

Selection is driven by two questions. Is the task route fixed in advance? If it is fixed, as with a score lookup or a fixed two-step flow, use a single tool call or a workflow; if it is open, with the next step depending on execution results, consider an autonomous agent. What is the cost of a wrong step? If it is low, asking again is enough and the route judgement stands; if it is medium or high, as with writing to a database, sending notifications or deleting files, drop one tier and add a human confirmation point before the dangerous action.

| Task characteristic | Recommended tier | Reason |
|---|---|---|
| Single query, clear tool | Single tool call | Stateless; an error affects only the current answer |
| Multi-step task, fixed route | Workflow | Predictable, debuggable and lower cost |
| Open steps, low error cost | Autonomous agent | Flexible route changes, and mistakes can be retried |
| Open steps, high error cost | Autonomous agent plus approval point | Retains flexibility while gating high-cost actions |
| Large task, many domains | Multi-agent | Parallel specialisation, after checking whether one agent suffices |

The rule of thumb: a fixed route uses a workflow, an open route uses autonomy; when the cost of error is high, drop a tier, add a gate and keep an audit trail. Each step up in autonomy requires another layer of guardrail.

\`\`\`python
def recommend(route_fixed: bool, error_cost: str) -> str:
    if not route_fixed and error_cost in ("中", "高"):
        return "自主 Agent + 人工确认点(高代价动作前设闸)"
    if not route_fixed:
        return "自主 Agent"
    return "工作流(或单步工具调用)"

for name, fixed, cost in [("查作业分", True, "低"),
                          ("发个性化提纲", False, "低"),
                          ("批改并写入成绩", False, "高")]:
    print(f"{name}: {recommend(fixed, cost)}")
\`\`\`

Four misreadings are common. Using a framework does not make a system an agent: a framework is scaffolding, and without an understanding of the loop it only gets a wrong loop into production faster. Autonomy is not automatically better, because cost, latency and unpredictability rise with the tier. Confusing use case with autonomy is another error: "coding agent" is a use-case label, not an autonomy label. Multi-agent is not a general solution either; two capable agents should not have to become five, because communication overhead and cross-role error propagation cancel the gains from division of labour.

When a system is expensive and behaves erratically, the first step is to revisit the two questions and re-tier rather than replace the framework. In most cases the autonomy was set too high.

If the cost of a wrong step for "automatically generate a personalised revision outline and send it by email" rises from low to high, for example because a wrong recipient leaks another student's progress, the tier should move from autonomous agent to autonomous agent plus a human confirmation point, placed after generation and before sending. A confirmation at the start of the task cannot intercept incorrect content generated midway, which is the easiest item to mark incorrectly on a selection card.

## Key points

- Agent types lie on two independent dimensions: autonomy sets the form and where control sits, while use case sets tools and permissions.
- Autonomy has four tiers: single tool call, workflow, autonomous agent and multi-agent; prefer the lowest tier that meets the requirement.
- The four use cases share one ReAct loop and differ mainly in toolset, context material and guardrails.
- LangGraph handles loop orchestration, AutoGen handles multi-agent collaboration, and MCP connects agents to tools.
- Selection depends on whether the route is fixed and the cost of a wrong step; high cost calls for a lower tier and an approval point before irreversible actions.
`;export{e as default};