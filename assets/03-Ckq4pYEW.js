var e=`---
title: The agent run loop: ReAct, termination, and trace observability
date: 2026-09-03
category: ai-basics
summary: The perceive-plan-act-observe loop, ReAct interleaving, termination controls, and trace observability in agent design.
tags: [ai-agent]
keywords: [agent loop, ReAct, chain of thought, execution trace, termination condition]
draft: false
---

Given a goal, an agent does not generate the complete answer in one pass. It repeatedly performs perception, planning, action, and observation in a loop. This section restricts its scope to the minimal form of a single agent executing sequentially, and covers the division of responsibilities in the four-stage loop, the necessity of looping relative to one-shot generation, the interleaved reasoning of ReAct, and the engineering role of termination conditions and trace recording.

The run loop is the mechanism through which model, context, planning, tools, and memory cooperate. Without a loop, these components remain unrelated parts; inside the loop, the model re-reads the context each round, planning selects the next step, tools execute it, and observations are written back. The loop also gives code outside the model an opportunity to inspect state, limit step count, and record the process.

## Structure of the four-stage loop

| Stage | Responsibility | Typical failure |
|---|---|---|
| Perception | Read the task, history, and latest observation and assemble the current context | Context truncated after growing too long; latest observation overlooked |
| Planning | Reason over the current context and decide the next step | Claiming a result was found without searching; misjudging goal status |
| Action | Parse the action and call a tool | Wrong tool name or arguments; action format fails to parse |
| Observation | Write the tool result back into the system | Long result left untruncated; error treated as success |

Consider the question "What is the difference between a foreign key and cascading delete?" The system first judges that the question involves two concepts and decides to retrieve course material. After the retrieval result returns, it reorganizes the answer; after the answer is emitted, it confirms delivery. The process contains several rounds of perception, planning, and action, each changing the context for the next round.

The four stages map onto the components of ReAct: Thought corresponds to planning, Action to acting, Observation to observing, and perception assembles the task, history, and latest observation into context.

## Why looping is necessary

One-shot generation fails for multi-step tasks for four reasons.

Information appears only after action. Before answering the question about foreign keys and cascading delete, the system does not know how the course material states the definitions. It must retrieve, read, and then answer. A single generation can only rely on knowledge that happens to reside in the model's parameters.

Each step depends on the previous output. Retrieval results determine how the answer is organized, and whether the answer is effective depends on the learner's response after delivery. Dependencies of this kind require incremental progress.

The environment fails. Tools time out, retrieval returns nothing, and file writes lack permission. A loop allows the system to retry, switch tools, or request assistance after observing a failure; one-shot generation has no second chance.

Errors can be localized. An intermediate error in a long generated answer propagates to the end; in a loop, each step depends only on the current observation, so a mistake requires redoing one step. The ReAct paper describes chain-of-thought reasoning that relies only on internal inference as a process that does not interact with the external environment, and argues that it accumulates hallucination; interleaving reasoning with action allows intermediate results to correct the reasoning continuously.

## ReAct interleaving

ReAct (Yao et al., 2022; ICLR 2023; arXiv:2210.03629) proposes interleaving reasoning and action in a language model, organizing each step with three records: Thought, Action, and Observation. Its central assumption is that reasoning and action reinforce each other: reasoning gives action a basis, and action gives reasoning external information.

| Component | Meaning | Teaching assistant example |
|---|---|---|
| Thought | Natural-language record of what is known, what is missing, and what comes next | "The question involves two concepts; definitions may be in the course material, so search first" |
| Action | One executable move, usually a tool name and arguments | \`search(foreign key); search(cascade delete)\` |
| Observation | The real result returned by the tool, written into the next round | "A foreign key is a field referencing another table's primary key..." |

Chain of thought (CoT) completes its reasoning before generating the answer and contains no Observation stage. ReAct reads the real result returned by the tool after each step, subjecting the reasoning to external facts. On multi-hop question answering tasks such as HotpotQA and FEVER, ReAct performs on par with or better than CoT; on interactive tasks such as ALFWorld and WebShop, it substantially outperforms imitation learning and reinforcement learning methods. The design principle supported by these results is that when outcomes depend on external state, reasoning should be interleaved with action rather than completed at the start of generation.

\`\`\`mermaid
flowchart TD
    A["user goal"] --> B["perceive: read context and latest observation"]
    B --> C["plan: Thought, decide the next step"]
    C --> D{"more action needed?"}
    D -- yes --> E["act: Action calls a tool"]
    E --> F["observe: Observation returns the result"]
    F --> B
    D -- no --> G["emit final answer"]
    C -. step limit or repeated action .-> H["abort: report or ask for help"]
\`\`\`

## Termination and responsibility for stopping

The loop does not stop by itself. Language models have no built-in stop switch, so stopping is the responsibility of the loop code rather than the model.

| Condition | Trigger | Example |
|---|---|---|
| Task complete | The model declares completion or emits a final answer | Both concepts found; answer emitted and the loop ends |
| Step limit reached | An external counter reaches its limit, for example ten steps | The question is too broad and ten rounds have not resolved it; stop and ask for clarification |
| Loop detected | The action sequence repeats, or several rounds make no progress | Searching the same term repeatedly without ever sending an answer |

Infinite loops are among the most costly failures in agent engineering. Beyond the three conditions above, admitting failure is also a legitimate termination: when the material does not exist, telling the learner and suggesting a different question is more reliable than retrying indefinitely.

The skeleton of the loop can be written as pseudocode:

\`\`\`
while True:
    perceive   update context (task + history + latest observation)
    plan       call the model -> Thought
    decide     if task complete: emit final answer, break
               if steps >= max_steps: report timeout, break
               if action repeats history: report loop, break
    act        parse Action from Thought, call the corresponding tool
    observe    append the tool result to context as Observation
    steps += 1
\`\`\`

## Trace observability and a minimal implementation

Every Thought, Action, and Observation from the first round to termination forms the trace. Traces support four kinds of work: replaying a failed run to determine whether the error occurred in reasoning, action, or observation; explaining to learners and teachers why the system answered as it did; serving as input for evaluation and acceptance; and providing samples for later improvement through prompt adjustment. Trace recording turns each decision from an internal process into inspectable text.

The program below implements the loop in pure Python 3 with no third-party dependencies. A lookup function stands in for the model and a retrieval function stands in for the tool; each round prints the Thought, Action, and Observation.

\`\`\`python
# mini_react_trace.py —— 课程助教最小 ReAct 循环(纯 Python 3,无依赖)
knowledge = {   # 模拟课程资料库
    "外键": "外键是引用另一张表主键、保证引用完整性的字段。",
    "级联删除": "删除父表行时,自动删除子表中引用它的行。",
}

def model(context):   # 模拟模型推理;真实场景换成 LLM 调用
    for term in knowledge:
        if term in context and knowledge[term] not in context:   # 定义还没查到才检索
            return ("Thought:学员问「%s」,先查资料。" % term,
                    "Action:检索(%s)" % term)
    return ("Thought:两个概念都查清了,组织三点式回答。", "Action:回答")

def tool(action):   # 模拟检索工具
    if "检索" in action:
        term = action[action.index("(") + 1:action.index(")")]
        return "Observation:" + knowledge[term]
    return "Observation:回答已发出。"

context, step, past_actions = "任务:解释外键与级联删除的区别。", 0, []
while step < 5:   # 终止条件之二:最大步数
    step += 1
    print("— 第 %d 轮 —" % step)
    thought, action = model(context)
    print(thought); print(action)
    if "回答" in action:   # 终止条件之一:宣告任务完成
        print("终止:任务完成"); break
    if action in past_actions:   # 终止条件之三:重复动作 → 死循环
        print("终止:检测到死循环"); break
    past_actions.append(action)
    observation = tool(action)
    print(observation)
    context += "\\n" + thought + "\\n" + action + "\\n" + observation   # 轨迹写回上下文
else:
    print("终止:已达最大步数")
\`\`\`

The output presents thinking, acting, and looking in turn. Removing the "definition not yet retrieved" check from \`model\` causes the program to search the same term every round until repeated-action detection fires, showing what an infinite loop looks like as a trace.

The trace also supports diagnosis. A loop that never stops usually means the model keeps concluding that it is one step away, so \`max_steps\` should be checked. Repeating the same action usually means observations are not being written back, so the model cannot see existing results. A trace that records a retrieval whose result never appears in the answer usually indicates context truncation, with the early observation already lost. A model claim that a tool succeeded when it was never called is a hallucination and should be verified against the tool's actual return value.

The loop discussed here is the simplest form: one agent, sequential execution. Multi-agent collaboration and memory retrieval add components on top; the skeleton remains the same.

## Key points

- The run loop consists of perception, planning, action, and observation, and is the mechanism through which the five components cooperate.
- Multi-step tasks require looping because information appears after action, steps depend on one another, environments fail, and errors need localization.
- ReAct interleaves Thought, Action, and Observation so that external results continuously correct internal judgment.
- Stopping conditions include task completion, a step limit, and loop detection; responsibility for stopping belongs to the loop code, not the model.
- The trace records reasoning, action, and observation per round and supports debugging, explanation, evaluation, and improvement.
`;export{e as default};