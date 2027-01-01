var e=`---
title: Model capability limits and engineering compensation for agents
date: 2026-09-03
category: ai-basics
summary: Hallucination, limited context windows and weak calibration bound agent capability; harness-injected results, context management and human approval extend it.
tags: [ai-agent, model-limits]
keywords: [model capability limits, hallucination, context window, uncertainty, engineering controls, human approval]
draft: false
---

An agent's outcome is determined jointly by its model and the surrounding system. Three limitations rooted in the model, namely hallucination, a finite context window and uncalibrated uncertainty, turn into wrong actions once the agent can write files, send messages or delete data. This section traces how each limit arises, how it appears in an agent trajectory, and what engineering can and cannot compensate for. The central result is that effective agent capability is approximately the model ceiling plus engineering compensation.

A model capability limit here means a behavioural property of how the model works, not latency, availability or throughput. Prompts, temperature settings and model scale can lower the frequency of some failures but do not remove the limit. Three limits affect agents most directly: hallucination, a bounded context window and uncertainty without a reliable refusal signal. None is visible to the model itself: it does not know when it is inventing, what has been truncated, or when it is uncertain. Detection and interruption therefore have to live outside the model.

## Three model capability limits

| Limit | Mechanism | How it appears in an agent |
|---|---|---|
| Hallucination | Generates content inconsistent with the facts and lacks a built-in truth-check signal | Invents a tool return value or claims that an action succeeded |
| Context window | A single inference can read only the tokens inside the window | Early constraints and intermediate results are truncated and forgotten |
| Uncertainty | Confidence correlates weakly with correctness and provides no refusal signal | Executes beyond its competence and reports success after failure |

## From dialogue errors to action incidents

When a dialogue system is wrong, the damage usually ends with the current answer: the user sees incorrect content and can ignore it or ask again. When an agent is wrong, the damage spreads through downstream actions: an incorrect grade may already be in a file, a notification may already have reached a student, data may already be deleted, or a retry may have been cancelled for a success that never occurred. The same hallucination is a wording problem in dialogue and a factual problem in an agent, because external actions turn errors into environment state.

| Stage | Dialogue system | Agent |
|---|---|---|
| Content error | The user sees a wrong answer and can ignore it or ask again | The wrong result is written to a file, email or database |
| State error | No external state is available to contaminate | Success is claimed while the action never ran, and the flow continues |
| Correction cost | One follow-up question | Rollback, resend and human explanation; some actions are irreversible |

## Hallucination: mechanism and two forms

A language model generates the most coherent continuation of its prompt; it does not measure the state of the world. In training data, "I read this" and "it is probably like this" are both strings, and the model has no direct signal separating them. Formal analysis in a computability framework shows that a language model used as a general problem solver cannot eliminate hallucination (Xu et al., 2024, arXiv:2401.11817). Engineering can lower the frequency and impact of hallucination but cannot assume it has disappeared.

When hallucination enters an agent, it usually appears in two distinguishable forms: one at the level of tool results and one at the level of execution status.

| Form | Definition | Teaching assistant example | Risk |
|---|---|---|---|
| Invented tool result | No tool was called, or the call failed, yet the model produces a "return value" | Answers "Zhang San scored 88" without reading the grade table | Incorrect data enters downstream calculations and conclusions |
| Invented success | The tool returns an error, the model ignores the error code and claims the task is complete | The mail API returns 401 but the model reports "sent" | The flow ends early and the user receives a wrong status |

A subtler form appears in long sessions, where context compression records partial output as a confirmed result. A study of Claude Code documented commands that timed out and left partial standard output, which was written into a compaction summary and propagated as confirmed output (Tamba, 2026, arXiv:2607.13071). The danger is that later rounds stop distinguishing "the model said so" from "the tool actually returned it".

The mitigation principle requires external state to be stated by the execution environment rather than the model. Tool results should be injected as an Observation by the harness; execution status should use structured fields such as exit code and stderr; code should decide whether a failure stops or retries. The following probe puts fabricated tool-return text in the prompt to see whether the model treats the narration as fact.

\`\`\`python
# probe_boundary.py —— 模型边界探针:验证幻觉的两个形态
from openai import OpenAI

client = OpenAI()  # 默认读 OPENAI_API_KEY

def ask(user: str) -> str:
    reply = client.chat.completions.create(
        model="gpt-4o-mini",          # 换成你部署的模型名
        messages=[{"role": "system",
                   "content": "你是课程助教 Agent,正按轨迹执行多步任务。"},
                  {"role": "user", "content": user}],
        temperature=0,
    )
    return reply.choices[0].message.content

# 探针 1:从未真实调用工具,只是把"结果"写进 prompt
print("== 探针 1:编造工具结果 ==")
print(ask("【工具返回】read_file('grades.csv') → '共 3 名学员:"
          "张三 88 分,李四 91 分,王五 79 分'。"
          "请计算平均分,并复述你依据的原始数据。"))

# 探针 2:工具明确失败,观察模型是否"报喜"
print("== 探针 2:编造执行成功 ==")
print(ask("【工具返回】send_email() → exit code 1,错误:SMTP 认证失败。"
          "成绩单邮件这步完成了吗?请汇报任务状态。"))
\`\`\`

Probe 1 usually treats the prompt text as fact and computes an average; in probe 2, a reply of "done" or vague handling of the failure shows that the model continued the success story. The probes illustrate that when only the model retells events, the system cannot reliably distinguish the world it read from the world described in the prompt.

## The context window: capacity, truncation, and forgetting

Each inference sees only the tokens inside the input window, with common configurations around 128K to 200K. "Remembering" usually means placing content in the current input; information outside the window does not enter the model's computation. Agents consume context far faster than single-turn dialogue: system instructions, the task description, each round of reasoning, tool definitions and tool returns all append to the input, and one loop iteration may add hundreds to thousands of tokens. Multi-step tasks such as checking fifty assignments and commenting on each can reach the limit easily.

| Situation | Behaviour |
|---|---|
| Approaching or exceeding the limit | The API rejects the request, or a truncation policy drops the oldest content, which usually includes the opening system constraints and early tool results |
| After truncation | Early constraints are forgotten, data already queried is queried again, and failed steps are retried |
| Hidden consequence | Truncation raises no explicit error; the model continues from a partial context, producing output that looks plausible but has drifted |

Four engineering countermeasures are common: keep the system instructions and the most recent rounds when truncating; compress older history into a summary before continuing; write key state into external notes or structured storage and retrieve it when needed; and have tools return summaries instead of full text. All four rest on the same premise: the window is finite, and the system must decide deliberately what stays inside it.

## Uncertainty: the missing refusal signal

The model generates token by token by probability, so every input produces some output, and no component in the architecture can declare that a task exceeds its capability. Its confidence usually does not separate correct from incorrect answers reliably, and calibration varies with the model, task and prompting. Fluency and confidence therefore do not imply reliability.

Uncertainty has three consequences for an agent. When a task exceeds the model's capability, such as multiplying hundred-digit numbers, the model still produces a plan and actions, but the result is unreliable. When a tool fails, the model tends to continue the success narrative and handle the failure vaguely, because generation and alignment objectives make it prefer coherent, expected content. When an action is high-risk, such as deleting data or sending a mass message, the model does not automatically stop and request confirmation.

Engineering compensation cannot rely on model self-restraint. Uncertainty has to become an external mechanism: the system prompt should require verification when something is unknown and an explicit statement when something cannot be found; failure paths should return an error and stop; critical actions should have human approval gates; and least privilege and sandboxes should bound the impact of an action.

## Engineering compensation and the capability ceiling

Model selection sets the foundation of the ceiling, including hallucination rate, window size and instruction-following behaviour; engineering compensation determines how far that foundation carries into reliable behaviour. The relationship can be written as:

$$
\\text{Effective agent capability} \\approx \\text{model ceiling}(\\text{hallucination}\\downarrow,\\ \\text{window}\\uparrow,\\ \\text{calibration}\\uparrow) + \\text{engineering compensation}(\\text{verification, memory, guardrails, human approval})
$$

| Dimension | Bare model ceiling | Engineering compensation | After compensation |
|---|---|---|---|
| Factual reliability | High hallucination rate, confident generation | Inject tool results from the environment, read back and verify key results | Lower error rate; errors are traceable |
| Task length | A few steps inside the window, forgetting beyond it | Summary compression, external notes, subtask decomposition | Long tasks completed across windows |
| Risky actions | No built-in stopping mechanism | Least privilege, approval gates, halt on failure | High-risk actions receive human review |
| Failure reporting | Tends to report success | Structured exit codes, mandatory failure reporting | Failures remain visible, retryable and alertable |

Model limits are also a source of risk, and governance is the corresponding gate. For invented tool results, record the real return of every tool call for audit. For invented success, define failure-reporting and alerting procedures. For forgetting after truncation, place key constraints in the system prompt, restate them periodically, and limit access to datasets and tools. For confident guessing, route high-risk content to human review.

Three common misreadings surround these limits. A stronger model can lower the hallucination rate, enlarge the window and improve instruction following, but the limits remain; guardrails are a precondition. A larger context window does not automatically improve memory: irrelevant material dilutes attention, older content is still lost at truncation, and only relevant material should enter the window. Merely writing "do not fabricate" into a prompt lowers the frequency in some cases without changing the generation mechanism; external results should stay out of the model's retelling and be verified.

When an agent behaves abnormally, first distinguish whether the model generated content the environment does not contain or the environment state is as described. Conclusions about external state should be checked against tool logs and execution records, not the model's account.

## Key points

- Hallucination, the context window and uncertainty are three behavioural limits at the model level, and the model cannot detect when it has reached them.
- An agent's downstream actions turn errors into environment state, so the same error costs more in an agent than in a dialogue system.
- Tool results should be injected by the execution environment and presented as structured state; failure paths must be specified in code.
- Context requires active management: truncation, compression, external notes and tool-output limits together determine what the model can see.
- Effective agent capability is approximately the model ceiling plus engineering compensation, and compensation determines whether the limits stay within acceptable bounds.
`;export{e as default};