var e=`---
title: Multi-agent frameworks in practice: LangGraph, AutoGen, and custom orchestration
date: 2026-09-03
category: ai-basics
summary: A comparison of state graphs, conversational frameworks, and custom orchestration, with criteria for selecting among them.
tags: [ai-agent, multi-agent]
keywords: [LangGraph, AutoGen, state graph, checkpointer, framework selection, Microsoft Agent Framework]
draft: false
---

An orchestrator built from a \`plan()\`, a \`for\` loop, and dictionary arguments can handle a fixed workflow in a few dozen lines. Requirements for resumable runs, human approval, and data-dependent routing expand that control logic into a tree of conditions, after which developers often begin building a generic scheduler. Frameworks provide their main value in the execution layer: state, loops, checkpoints, and human intervention.

Multi-agent frameworks do not replace collaboration design. Topology, role division, message schemas, and evaluation remain application responsibilities. The comparison below covers state graphs, conversational frameworks, and custom orchestration, then rewrites an orchestration example with LangGraph to show what a framework takes over and where its boundary lies.

## The framework's responsibility boundary

A multi-agent system has three layers. The design layer defines topology and message schemas. The execution layer handles state transitions, loops and conditional edges, checkpoints, and human intervention. The capability layer supplies models, tools, memory, and evaluation. A framework mainly takes over the execution layer; the capability layer comes from model providers and external services, and the design layer remains with the application developer.

\`\`\`text
┌────────────────────────────────────────────────┐
│ Design layer (the framework leaves it alone):  │
│   topology (orchestrator / pipeline / debate)  │
│   plus the message schema                      │
├────────────────────────────────────────────────┤
│ Execution layer (the framework takes over):    │
│   state flow, loops, conditional edges,        │
│   checkpoints, human intervention              │
├────────────────────────────────────────────────┤
│ Capability layer (called, never rewritten):    │
│   model, tools (MCP), memory, evaluation       │
└────────────────────────────────────────────────┘
\`\`\`

Framework abstractions can obscure the prompts and messages actually sent to a model, so debugging often requires inspecting the underlying call. Anthropic's "Building Effective Agents" notes that successful systems tend to use simple, composable patterns and that framework abstractions can hide the actual prompts and responses. The decision should weigh the implementation time a framework saves against the cost of learning and debugging it; design complexity and tooling complexity are separate concerns. The warning does not reject frameworks. It asks that their abstractions be understood before they are relied on.

## Three orchestration routes

LangGraph expresses a workflow as a state graph: nodes correspond to worker functions, edges carry data and control flow, and state resides in one shared table. AutoGen expresses collaboration as a conversation in which roles take turns until a termination condition is met. Custom orchestration uses function calls, loops, and dictionaries to pass state.

| Dimension | LangGraph | AutoGen family | Custom |
|---|---|---|---|
| Core abstraction | State graph: nodes, edges, and state | Conversation: agents take turns | Function chain and hand-written loop |
| Control flow | Conditional edges and cycles, checkable at compile time | Turn-taking rules and termination conditions | \`if\` and \`for\` in code |
| State management | Explicit state with per-step snapshots | Conversation history and explicit memory | A dictionary passed by the application |
| Loops and retries | Conditional edges; failures stored in state | Conversation rules and tool callbacks | Hand-written loops and backoff |
| Resumable runs | A checkpointer keyed by \`thread_id\` | Conversation persistence | Requires a custom implementation |
| Human intervention | \`interrupt()\` suspends and resumes | A human can speak as an agent | Requires a custom input channel |
| Suitable setting | Complex workflows requiring audit and recovery | Open-ended multi-role discussion | Learning, prototypes, and small workflows |

All three routes can implement the same orchestrator-worker design. Their differences lie in engineering capabilities and maintenance cost: state visibility, conditional routing, resumable runs, and human intervention are implemented in different ways. Topology and protocol are design assets; a framework is an execution vehicle.

## LangGraph's state-graph model

StateGraph has five core elements. State is the table shared by the graph. A node is a function that reads state and returns an incremental update. An edge defines a fixed direction. A conditional edge selects the next node from state. A checkpointer saves a snapshot after each node executes. A cycle is an edge pointing back to an upstream node, and parallelism is a node fanning out to several successors.

Checkpoints are stored under \`thread_id\` and provide the basis for resumable runs, replay, and failure recovery. \`interrupt()\` suspends execution inside a node until external input arrives. Error handling follows the same structure: a node writes the error into state, and a conditional edge routes the flow to a terminal node or a repair branch. Control flow becomes a structure that can be inspected and replayed.

## AutoGen's conversational model and version history

AutoGen organizes collaboration through dialogue. In the classic form, a set of \`ConversableAgent\` instances joins a \`GroupChat\` manager, termination conditions are specified, and the manager determines speaking order. The model suits brainstorming, multi-role discussion, and exploratory tasks, where speaking content and turn-taking rules benefit from flexibility.

Version history belongs in the evaluation because older tutorials still describe the 0.2 conversational API. AutoGen 0.4, released in January 2025, adopted an event-driven architecture. In October 2025, Microsoft announced the convergence of AutoGen and Semantic Kernel into Microsoft Agent Framework, and AutoGen entered maintenance mode. Microsoft Agent Framework reached 1.0 GA in April 2026, while the community AG2 fork continues the classic conversational API.

Control flow in a conversational model resides in the turn-taking rules. Why a particular role speaks next, and after how many turns the conversation terminates, is less explicit than in a state graph. Workflows that demand strict steps and fixed formats require additional turn-taking and termination configuration, and debugging relies more heavily on the conversation record.

## Custom orchestration and selection

Custom orchestration is valued for transparency. The developer implements state merging, retry semantics, and schema validation, so concepts in framework documentation map onto mechanisms already built. Teaching demonstrations, small codebases, and workflows without resumable-run requirements can use function calls and dictionaries. When a project starts implementing a generic scheduler, a configurable DAG, or checkpoint persistence, custom code has entered the territory of rebuilding a framework and should be evaluated for migration.

Selection has to separate design problems from execution problems. A flawed collaboration topology, a missing message schema, or an unclear tool boundary does not disappear when a framework is adopted. A framework improves the observability and recoverability of execution; design defects still require fixes in the application layer.

| Project situation | Recommended route | Rationale |
|---|---|---|
| Complex workflow needing precise steps, retries, concurrency, and audit | LangGraph | State graphs make control flow explicit; checkpointer and \`interrupt()\` support recovery and human intervention |
| Open-ended multi-role discussion, brainstorming, exploratory work | AutoGen family or Microsoft Agent Framework | Turn-taking supports free-form dialogue; production deployments should assess maintenance status and the successor framework |
| Multi-round reflection and self-evaluation inside one agent | No framework | Two model calls inside one loop suffice |
| Learning, prototype validation, or a small codebase | Custom | No dependencies and transparent behavior; migrate after crossing the stop-loss line |
| Cross-framework interoperability and MCP tool access | Check protocol support first | MCP covers tool connection and A2A covers agent interoperability; support varies by framework |

## Rewriting the orchestration flow with LangGraph

The example rewrites the retriever, calculator, and writer as a graph. \`retrieve\` only queries data, \`compute\` performs calculations, and \`answer\` shapes the response; \`WorkState\` declares the fields. \`route_after_retrieve\` checks \`error\` and routes failures to \`END\`, leaving the exception in state instead of interrupting the process.

\`\`\`python
# ta_langgraph.py — exercise: rewrite the chapter 02 demo (retriever + calculator + writer) with LangGraph
# Requires: pip install langgraph (online; it pulls in the checkpoint dependencies)
# Offline fallback: the three node functions are plain Python. Without the dependency, call them in
#                  retrieve -> compute -> answer order and merge every returned dict into one state.
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

try:  # support both LangGraph generations: MemorySaver is called InMemorySaver in newer versions
    from langgraph.checkpoint.memory import MemorySaver as Saver
except ImportError:
    from langgraph.checkpoint.memory import InMemorySaver as Saver

CLASS_AVG = 86.0  # chapter 3 class average (teaching statistics)
GRADES = {        # learner records: {learner: chapter 3 exercise scores} (a dict standing in for long-term memory)
    "xiaoming": [85, 90, 78],
    "xiaohong": [92, 88, 95],
}
DISPLAY = {"xiaoming": "Ming", "xiaohong": "Hong"}


class WorkState(TypedDict, total=False):
    """The explicit state shared by the whole graph: the carried dict of chapter 02, collapsed into one table"""
    question: str    # the learner's question
    learner_id: str  # who is asking
    scores: list     # retriever output
    avg: float       # calculator output
    gap: float       # calculator output (difference from the class average)
    answer: str      # writer output
    error: str       # why any step failed: failure enters the state instead of escaping the process


def retrieve(state: WorkState) -> dict:
    """Retriever node: only looks things up; in production, one model call with the retriever prompt"""
    learner = state.get("learner_id") or ("xiaoming" if "my" in state.get("question", "") else "xiaohong")
    scores = GRADES.get(learner)
    if scores is None:
        return {"learner_id": learner, "error": "no such learner on file: %s" % learner}
    return {"learner_id": learner, "scores": scores}


def route_after_retrieve(state: WorkState) -> str:
    """Conditional edge: with an error go to end (the error stays in state for inspection), else compute"""
    return "end" if state.get("error") else "compute"


def compute(state: WorkState) -> dict:
    """Calculator node: only computes, never looks up; average and distance from the class"""
    scores = state["scores"]
    avg = sum(scores) / len(scores)
    return {"avg": round(avg, 1), "gap": round(avg - CLASS_AVG, 1)}


def answer(state: WorkState) -> dict:
    """Writer node: only shapes the language; in production this is where the LLM writes the comment"""
    name = DISPLAY[state["learner_id"]]
    avg, gap = state["avg"], state["gap"]
    trend = "above" if gap >= 0 else "below"
    return {"answer": "%s, your average over the three chapter 3 exercises is %s, %s the class average (%s)."
                      % (name, avg, trend, CLASS_AVG)}


def build_graph():
    """Turn chapter 02's plan() + for loop into a graph: nodes = workers, edges = data flow"""
    builder = StateGraph(WorkState)
    builder.add_node("retrieve", retrieve)
    builder.add_node("compute", compute)
    builder.add_node("answer", answer)
    builder.add_edge(START, "retrieve")
    builder.add_conditional_edges("retrieve", route_after_retrieve,
                                  {"compute": "compute", "end": END})
    builder.add_edge("compute", "answer")
    builder.add_edge("answer", END)
    # checkpointer: one checkpoint after every node (keyed by thread_id),
    # the floor for resuming and replay; human intervention can suspend on it with interrupt().
    return builder.compile(checkpointer=Saver())


def run_case(question, thread_id, learner_id=None):
    app = build_graph()
    inputs = {"question": question}
    if learner_id:
        inputs["learner_id"] = learner_id
    result = app.invoke(inputs, config={"configurable": {"thread_id": thread_id}})
    if result.get("error"):
        print("[failure] %s" % result["error"])
        return result
    print("learner asks: %s" % question)
    print("delivered   : %s" % result["answer"])
    print("state snapshot: learner=%s scores=%s avg=%s gap=%s" %
          (result["learner_id"], result["scores"], result["avg"], result["gap"]))
    return result


if __name__ == "__main__":
    run_case("teacher, what were my three chapter 3 exercise scores?", "ta-001")
    print()
    run_case("teacher, look up this learner's three scores", "ta-002", learner_id="nobody")
\`\`\`

\`WorkState\` collapses the carried dictionary into an explicit state table. Node functions change from receiving and returning dictionaries to receiving state and returning incremental updates. The two cases cover a normal query and a failure path in which the learner record does not exist.

The two implementations are close in size, and the difference lies in execution capabilities. The custom version needs additional code for snapshots, recovery, conditional routing, and human interruption. The graph version obtains those capabilities through a checkpointer, conditional edges, and \`interrupt()\`. A demonstration with three linear workers does not require a full framework; production architecture should follow workflow complexity and audit requirements.

## Key points

- A framework takes over the execution layer; topology, message schemas, prompts, and evaluation remain application responsibilities.
- LangGraph expresses control flow as a state graph, while checkpoints and \`interrupt()\` support recovery and human intervention.
- AutoGen adopts a conversational model suited to open-ended discussion; AG2 continues the classic API, and AutoGen has been in maintenance mode since October 2025.
- Custom orchestration suits teaching, prototypes, and small workflows; generic schedulers, configurable DAGs, or persistence requirements justify a framework reevaluation.
- A framework reduces execution complexity without repairing defects in collaboration design.
`;export{e as default};