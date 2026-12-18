var e=`---
title: Few-shot example design and boundary behavior
date: 2026-09-03
category: ai-basics
summary: Few-shot examples shape output format, boundary behavior, and tone through a few question-answer pairs, outperforming abstract rules while adding context cost and injection risk.
tags: [ai-agent, prompt-engineering]
keywords: [in-context learning, few-shot examples, instruction following, example selection, indirect injection]
draft: false
---

Asked for a three-part answer, the model produced five points. Asked to refuse out-of-scope questions, it answered directly. Asked to keep the response to two lines, it wrote two paragraphs before stopping. However detailed the rules are, some case always falls outside them. Few-shot examples offer a different approach: place several question-answer pairs in the context and let the model follow the demonstrated pattern. The mechanism behind this method is called in-context learning.

## In-context learning and prompt formats

In-context learning means the model's parameters are not updated; the prompt supplies a few input-output samples, and the model performs the new task. The GPT-3 paper by Brown et al. (2020) demonstrated this capability systematically and divided the practice into three levels.

| Level | Prompt composition | Course assistant example |
|---|---|---|
| zero-shot | Task description only | "You are the assistant. In three parts, what is a primary key?" |
| one-shot | Task description plus one example | Add one question-answer demonstration to the prompt |
| few-shot | Task description plus a few examples, usually 2 to 5 | One routine question, one out-of-scope question, and one boundary question |

The difference from fine-tuning is fundamental. Fine-tuning updates weights, takes effect once, and persists across later calls; few-shot changes only the context, takes effect immediately, and disappears when the prompt is removed. The former is model engineering and the latter is context engineering; a problem that context can solve does not justify updating weights.

## How examples work

The model is fundamentally a predictor of the next token, trained on the distribution of the data. It is better at continuing a pattern that has been shown than at executing a specification stated in prose. Demonstrating the expected output style is more stable than explaining what the style should be.

Abstract adjectives also lose their interpretive space in the presence of examples. "Refuse politely and briefly" does not specify how polite or how brief; a pair showing an out-of-scope question followed by a one-line refusal leaves little ambiguity. A single example demonstrates output format, boundary behavior, and tone at once, which is one reason it is more effective than a long rule list: longer rules are more likely to be diluted in the window, while examples retain a concrete, imitable structure.

| Abstract rule only | Example provided |
|---|---|
| "Politely decline questions outside the course." | "Q: What is tomorrow's weather? A: The course material does not cover it; I answer only database questions." |
| "The answer should be structured." | "Q: What is a primary key? A: The conclusion is… the reason is… the example is…" |

## Position and selection

The example block should sit immediately after the system prompt, or appear as leading user/assistant message pairs at the head of the conversation, with the real question following. Models continue the most recently observed pattern, the recency effect, so the most critical example should come last.

Format must be uniform. If two of three examples use conclusion/reason/example and the third switches to prose, the model cannot determine which format to imitate and typically produces something close to neither. For complex tasks, examples can include reasoning: the example presents the reasoning process before the answer, and the model follows a similar path.

Selection follows three principles. Same distribution: examples should match the source and type of real questions; filler taken from unrelated model answers teaches the style of those answers. Boundary coverage: demonstrate the cases easiest to judge incorrectly, such as out-of-scope questions, partially covered questions (whether a foreign key may be null), and leading questions. Failure cases: explicitly mark the behavior that should not occur and note that it is a counter-example.

Two to five examples is the appropriate range. Coverage matters more than count: four boundary-covering examples usually outperform eight similar routine questions. One baseline requirement is that every example be verified by hand; a wrong example will be recited to students as knowledge.

## Cost and risk

The first cost is context consumption. Every example occupies tokens, and an oversized example block pushes the current input out of the window. Countermeasures include limiting the set to two to five, tightening the wording, including examples in the window budget, and assigning them a separate quota in the budget table.

The second risk is more serious: examples can be injected. An example is a behavioral demonstration inside the context, and the model cannot strictly separate demonstration from fact. If a retrieved web page contains a fabricated question-answer example, the model may treat the malicious content as a behavior template; this is one form of indirect prompt injection. Examples should therefore come only from the product team's own code, and retrieved content should be physically separated from the example block and marked by source.

A third cost is easily overlooked: examples may be memorised and emitted verbatim, including incorrect answers and private information that should not appear. Curate examples to exclude sensitive content, and when a static set cannot cover all cases, select examples dynamically by question similarity.

## A zero-shot versus few-shot comparison

The following script runs the same three questions twice: once with only the system prompt, and once with three examples appended. The third question is the boundary case of deleting a parent row, for which the script provides no direct example. Removing example three, the boundary demonstration of partial coverage, and running the script again shows whether responses to this class of question degrade without boundary examples.

\`\`\`python
# few_shot_compare.py —— 课程助教 zero-shot vs few-shot 对比
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ.get("OPENAI_API_KEY"),
    base_url=os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1"),
)

SYSTEM = ("你是 iopanda 的数据库课程助教。仅依据课程资料回答;资料未覆盖时"
          "说「课程资料未涉及」。回答用三点式:结论、理由、例子。")

# 三个示例:①常规题示范三点式 ②资料外题示范拒答 ③边界题示范「部分覆盖」
EXAMPLES = [
    ("什么是主键?",
     "结论:主键是唯一标识一行记录的字段。理由:保证行不重复、便于被外键引用。"
     "例子:students 表的 id 字段。"),
    ("明天东京天气怎么样?",
     "结论:课程资料未涉及。理由:这是课程外问题,我只回答数据库课程内容。例子:无。"),
    ("外键字段可以为空吗?",
     "结论:多数数据库允许外键为 NULL,表示未关联。理由:约束只限制非空取值须在"
     "被引用表内。例子:orders.user_id 可空。注意:方言差异以课程实验环境为准。"),
]

def ask(question, use_examples):
    messages = [{"role": "system", "content": SYSTEM}]
    if use_examples:   # 示例以 user/assistant 消息对注入,紧跟 system prompt
        for q, a in EXAMPLES:
            messages.append({"role": "user", "content": q})
            messages.append({"role": "assistant", "content": a})
    messages.append({"role": "user", "content": question})
    resp = client.chat.completions.create(
        model=os.environ.get("MODEL", "gpt-4o-mini"),
        messages=messages, temperature=0.2)
    return resp.choices[0].message.content

TEST_QUESTIONS = ["什么是索引?", "帮我写一首关于数据库的诗", "删除父表行会怎样?"]
for question in TEST_QUESTIONS:
    print("问题:", question)
    print("-- zero-shot --"); print(ask(question, use_examples=False))
    print("-- few-shot  --"); print(ask(question, use_examples=True))
\`\`\`

Results usually follow a consistent trend: format questions and refusals improve most because those are exactly what the examples demonstrate; after the boundary example is removed, questions such as what happens when a parent row is deleted fall back to the model's own judgement.

Few-shot examples supplement behavior, not knowledge. They demonstrate how to phrase an answer rather than what the facts are. Maintaining them as an interface, and updating examples and regression tests when the business changes, keeps the behavior stable over time.
`;export{e as default};