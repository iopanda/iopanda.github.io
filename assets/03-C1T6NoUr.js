var e=`---
title: ReAct: interleaving reasoning and action in tool-using agents
date: 2026-09-03
category: ai-basics
summary: How the ReAct loop grounds reasoning in tool observations, why it reduces hallucination relative to chain-of-thought, and what serial execution costs.
tags: [ai-agent, planning-reasoning, react]
keywords: [ReAct, tool use, observation injection, function calling, grounding]
draft: false
---

A teaching assistant must answer: "Zhang scored 86 and 92 on two quizzes. Is the average above the 85 distinction line?" With chain-of-thought, the model can produce a complete derivation: assume the scores are 86 and 92, sum to 178, divide by two, get 89, and 89 clears 85. Not one step is wrong, but the derivation rests on an unverified premise: where did 86 and 92 come from? If the model misremembers the student, or quietly attaches Li's scores to Zhang, the chain will be self-consistent and entirely wrong.

ReAct handles this by reading the grade file first and continuing from a real observation. It interleaves reasoning (Reason) with action (Act): when reasoning reaches a step that needs external information, the agent calls a tool to obtain an observation (Observation), then feeds that observation into the next reasoning step. Yao et al. (2022) introduced this structure and evaluated it on question answering, fact verification, and interactive decision tasks. This section covers the loop structure, the observation-injection constraint, two encodings of actions, and the costs and engineering countermeasures that serial execution imposes.

## The definition and loop structure of ReAct

ReAct stands for Reason + Act. In each round the model alternates between two outputs: a reasoning trace (Thought, containing the subgoal, the reason for the action, and an analysis of the observation) and an action instruction (Action, naming the tool and its arguments). The tool's result returns to the context as an Observation, written back by the execution layer, and drives the next Thought. The loop corresponds to the perception–planning–action–observation architecture and is a concrete implementation of the agent run loop.

A complete trajectory looks like this:

\`\`\`text
Thought 1: I need the grade data before I can verify Zhang's two quiz scores.
Action 1:  read_scores["data/scores.json"]
Observation 1: Zhang: quiz 1 = 86, quiz 2 = 92; Li: quiz 1 = 74 ...
Thought 2: Zhang's scores are confirmed at 86 and 92. Next, average them and compare with 85.
Action 2:  calc["(86 + 92) / 2"]
Observation 2: 89.0
Thought 3: 89.0 is above 85, so the distinction line is met. Done.
Final Answer: Zhang's average is 89, above the 85 distinction line.
\`\`\`

Compared with CoT, which compresses all reasoning into one generation and simulates it entirely inside the model, ReAct splits reasoning into rounds; after each round it can call a tool to verify, then continue from new evidence. ReAct therefore fits tasks that need external data or must execute actions, while CoT fits reasoning within a single step when all required information is already in context.

## Observation injection and grounding

CoT fails in two ways on tasks that depend on external data. First, it lacks external observations: for a question such as "find the student with the most absences this term," no chain, however complete, has a data source. Second, hallucination and error propagation appear along the chain: an intermediate step may invent a seemingly obvious fact, and later steps build neatly on that error; self-consistency makes the result hard to detect.

ReAct counters this by grounding reasoning in a real environment. Thought decides what must be queried or verified, Action turns the reasoning into a tool call, and Observation returns an external result that corrects the subsequent Thought; if an intermediate inference invents a number, the next observation exposes it. The paper summarizes the mechanism as follows: reasoning traces help the model induce, track, and update action plans and handle exceptions, while actions let the model interface with external sources such as knowledge bases and environments.

Empirically, Yao et al. (2022) reported that on HotpotQA and FEVER, ReAct overcame the hallucination and error propagation of CoT by interacting with a simple Wikipedia API. On two interactive decision benchmarks, ALFWorld and WebShop, ReAct used only one or two in-context examples and outperformed imitation and reinforcement learning methods by an absolute success rate of 34% and 10% respectively. The experiments did not replace the model or fine-tune it; only the way the model was used changed.

One constraint in the loop is easy to relax: an Observation must be the real result written back into the context by the execution layer, not something the model narrates. If the model is allowed to describe what the tool returned, it can fill gaps, polish, or guess at exactly the point where a real value matters most. The execution layer calls the tool in code, appends the return value directly to the next message, and the model only reads it; the system prompt also forbids inventing observations. The constraint matches the input-guardrail principle: external state is passed by code rather than restated by the model.

## Two encodings of an action

The same loop can hand an Action to the execution layer in two ways:

| Encoding | Action form | Parsing and validation | Compatibility and constraints |
|---|---|---|---|
| Text protocol | model emits \`Action: tool_name["argument"]\` | code parses it with a regular expression; the format is fragile | runs against any OpenAI-compatible endpoint |
| function calling | model returns structured \`tool_calls\` with tool names and JSON arguments | the execution layer parses and validates the arguments, invokes the tool, and writes the result back as a \`tool\` message | requires server support for structured tool calls |

Both encodings play the same role in the loop; they differ only in how the action is declared. The text protocol encodes tool names and arguments as free text, which any chat completion endpoint can carry, but a stray quote or a change in bracket style breaks parsing. Function calling declares the action as structured fields, passing name and arguments separately, which makes parsing more stable. Yao's original implementation used the text protocol; most products today use function calling. Neither changes the semantics of Thought–Action–Observation; the action's representation in the message is the only difference.

## Implementing a multi-step task

Building on a minimal ReAct implementation, the multi-step loop contains three parts: a system prompt (protocol and tool table), a tool table (mapping tool names to functions), and a loop (call the model, parse the action, execute the tool, inject the Observation). There are three termination conditions: the model outputs \`Final Answer\`, the step limit is reached, or action parsing fails. Unlike the minimal version, the system prompt here requires the Thought to state what has been completed, why this step is needed, and what comes next, so that each step's intent can be checked; this is also the basis for later invalid-step statistics.

\`\`\`python
"""react_multi.py — TA multi-step ReAct: read grades -> compute -> decide, within 5 steps."""
import json
import re
from openai import OpenAI

client = OpenAI()            # reads OPENAI_API_KEY; add base_url=... for a self-hosted endpoint
MODEL = "gpt-4o-mini"        # replace with the deployed model name

SYSTEM = """Act as a teaching assistant agent working in ReAct format. Each round output only:
Thought: model reasoning (what is done / why this step / what comes next)
Action: tool_name["argument"]
When the task is complete output: Final Answer: the final answer
Available tools: read_scores["path"], calc["expression"]. Observation is injected by the system; never invent one."""

def read_scores(path: str) -> str:
    """Tool 1: read the grade JSON, return at most 1200 characters."""
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    lines = [f"{name}: quiz 1 = {v['quiz1']}, quiz 2 = {v['quiz2']}"
             for name, v in data.items()]
    text = "\\n".join(lines)
    return text[:1200] + ("\\n...(truncated)" if len(text) > 1200 else "")

def calc(expr: str) -> str:
    """Tool 2: restricted calculator; anything outside the whitelist is rejected."""
    if not re.fullmatch(r"[\\d+\\-*/().\\s]+", expr):
        return "error: expression contains illegal characters"
    try:
        return str(eval(expr, {"__builtins__": {}}, {}))
    except Exception as exc:
        return f"error: {exc}"

TOOLS = {"read_scores": read_scores, "calc": calc}

def run(task: str, max_steps: int = 5) -> str:
    """The ReAct loop: each Thought carries a plan; Observation is injected by code."""
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": task}]
    for step in range(1, max_steps + 1):
        reply = client.chat.completions.create(
            model=MODEL, messages=messages, temperature=0)
        text = reply.choices[0].message.content or ""
        print(f"\\n===== step {step} =====\\n{text}")
        if "Final Answer:" in text:
            return text.split("Final Answer:", 1)[1].strip()
        m = re.search(r'Action:\\s*(\\w+)\\[["\\']([^"\\']+)["\\']\\]', text)
        if not m:
            return "failed: could not parse Action, terminating per protocol"
        name, arg = m.group(1), m.group(2)
        try:
            obs = TOOLS[name](arg)          # Observation is injected by code,
        except Exception as exc:            # never narrated by the model (guardrail)
            obs = f"tool failed: {exc}"
        print(f"---- Observation: {obs[:200]}")
        messages += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"Observation: {obs}"}]
    return "max steps reached without completion, terminating."

if __name__ == "__main__":
    task = ("Read data/scores.json, compute Zhang's average across the two quizzes, "
            "then decide whether it reaches the 85 distinction line and explain why.")
    print(run(task))
\`\`\`

On a run, the first step's Thought only decides to read the file; Observation 1 returns the whole class's scores, so the model must pick Zhang out itself. A model working from memory might use Li's scores in the calculation. Step 2 quotes 86 and 92 from the observation and calls the calculator; step 3 compares 89.0 with 85 and stops. Each step does one thing, so any failure is locatable from the log: bad read, bad arithmetic, or bad comparison. Each Thought also serves as the justification for the next Action, so the visibility of reasoning continues to hold across rounds.

## Costs and limits of applicability

ReAct has a clear cost structure: each action requires a complete reasoning round, so more actions mean more calls and more tokens; the loop is inherently serial, alternating reasoning and action without the ability to skip ahead. Checking the scores of forty students requires forty tool calls and forty reasoning rounds, even though those queries are independent.

Trajectories keep growing. Every round's full text enters the context, and later in a long run the model may forget the original task or get stuck calling the same tool repeatedly. Production systems usually apply three measures: observation truncation, a hard step limit, and duplicate-action detection. For independent subtasks, forming an overall plan first and then executing in parallel is the direction opened by Plan-and-Execute and LLMCompiler; article 04 discusses the separation of planning and execution.

| Symptom | Cause | Treatment |
|---|---|---|
| A long task costs a round of calls per step in latency and fees | ReAct is serial; reasoning and action alternate | switch to Plan-and-Execute; schedule independent queries in parallel |
| The model forgets the task after the trajectory grows | every round's full text enters the context | truncate observations; compress history |
| The same tool is called repeatedly | reasoning contains no new information and the model loops | step limit; duplicate-action detection |
| Thought is complete but Action is unrelated | Thought is text and does not guarantee action quality | inspect tool descriptions and argument examples; add few-shot trajectory examples |
| The model fills in an Observation | the model narrates the observation itself | always inject observations from code |
| Format drift causes a parse failure | a long conversation dilutes the protocol | terminate on parse failure, or switch to function calling |

## Key points

- ReAct interleaves reasoning and action in a Thought → Action → Observation loop, with each round's reasoning corrected by external observations.
- Observations must be injected by the execution layer; narration by the model breaks grounding and invites fabrication.
- Yao et al. (2022) reported that ReAct reduced the hallucination and error propagation of CoT on HotpotQA and FEVER using a simple Wikipedia API, and outperformed imitation and reinforcement learning methods by an absolute success rate of 34% and 10% on ALFWorld and WebShop respectively.
- Actions can be encoded as a text protocol or as function calling; the loop logic is the same, while declaration format and parsing stability differ.
- The main costs are one reasoning round per step and serial execution; a step limit, observation truncation, and duplicate-action detection are essential safeguards.
`;export{e as default};