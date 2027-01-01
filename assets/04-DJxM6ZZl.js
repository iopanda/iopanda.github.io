var e=`---
title: Structured output constraints: syntax, schema, and the validation loop
date: 2026-09-03
category: ai-basics
summary: Structured output is the interface contract between a model and downstream code. This section compares four constraint mechanisms and builds a parse-validate-retry-degrade loop.
tags: [ai-agent, prompt-engineering]
keywords: [structured output, JSON Schema, validation loop, function calling, graceful degradation]
draft: false
---

Structured output is an agreement under which a model returns machine-readable data in a predefined pattern, so downstream code can parse, validate, and store it without human transcription. Each consumer in an agent — a question bank, a grade table, a tool signature — is deterministic code that accepts only data of a determined shape. A model is a probabilistic sampler whose output matches the agreed format only most of the time, so the format must become a protocol the code can enforce.

## Valid syntax and conforming shape

Structured output replaces free text with data code can consume directly. In practice the format is JSON, with a JSON Schema fixing field names, types, and allowed values. Failing either layer makes the payload unusable: valid JSON must parse with \`json.loads\`, and the shape must have every key, correct types, and legal enum values. A quiz-item agreement looks like this.

\`\`\`json
{
  "topic": "外键", "difficulty": "easy",
  "question": "外键的作用是?",
  "options": ["保证引用完整性", "加速查询"], "answer": 0
}
\`\`\`

\`answer\` stores the correct option's index and the grader compares against it. Field names, index origin, and value semantics belong to the protocol; a model claiming to return JSON is not a guarantee.

| Failure | How it appears for the assistant |
|---|---|
| JSON wrapped in prose | "Great! Here is the question: {…} Does it work?" makes the parser throw |
| Field-name drift | \`answer\` today, \`correct_index\` tomorrow; storage and grading break |
| Type drift | \`answer\` arrives as the string \`"1"\`; integer comparison fails |
| Probabilistic breach | Syntax-only JSON mode measures roughly 95%–98% conformance, leaving tens of thousands of bad payloads per million requests |

Probabilistic breach matters most: a 95% rate sounds high, yet failures are unpredictable and cannot be enumerated in a prompt, while downstream code is deterministic and one bad payload can stall storage or grading.

## Four constraint mechanisms

The weakest layer states the requirement in the prompt: a system prompt asks for a JSON object only, with no explanation or markdown fence. It costs nothing and works with any model, but guarantees neither syntax nor shape, so it suits prototypes and non-critical paths.

The platform-level mechanism is \`response_format\`. JSON mode (\`response_format={"type": "json_object"}\`) guarantees valid JSON but no shape, and the prompt must contain the word json. Structured Outputs, offered by OpenAI since August 2024, passes a schema through json_schema with strict enabled and compiles it into the decoder, masking illegal tokens during sampling; OpenAI reports 100% shape conformance on supported models. Strict mode demands \`additionalProperties: false\` on every object and every key in required, and a response must be checked for \`message.refusal\`, since a refusal returns empty content.

The third mechanism constrains actions: function calling. The request declares tools whose \`parameters\` are JSON Schemas, and the model may select only declared names and parameters. The result arrives as structured \`tool_calls\`, with arguments in \`function.arguments\` still a serialised string that needs another parse. The official guidance separates the cases: function calling invokes a tool, structured outputs deliver data.

| Mechanism | Where the constraint applies | Syntax | Shape | Fits |
|---|---|---|---|---|
| Prompt request | The prompt | No | No | Prototypes, non-critical paths |
| JSON mode | Platform decoding | Yes | No | Valid JSON is sufficient |
| Structured Outputs | Platform decoding | Yes | Yes | The model delivers structured data |
| function calling | Decoding and tool declaration | Yes | Argument level | The model calls tools |

Constraint strength increases across this spectrum, yet validation on the code side cannot be skipped.

## The validation loop and degradation

A platform guarantee does not cover at least three failure classes: refusals (empty content), truncation (\`finish_reason\` is length and the JSON is half generated), and semantic errors (a legal enum value with wrong content, such as labelling a hard question easy). The loop is assembled locally in five steps: check refusal and finish_reason; strip fences and prose, then run \`json.loads\`; validate keys, types, and enums; on failure, splice the error back into the prompt and retry a bounded number of times; when retries are exhausted, degrade explicitly to a human or a rephrased request, never passing bad data downstream.

A useful mental model places model output at the same trust level as user input and scraped web pages: all are untrusted content, and trust comes from code validation rather than a model promise.

## A parser that fails explicitly

The parser below simulates three consecutive outputs from a quiz model: the first is syntactically invalid (single quotes and a fence), the second violates the shape (\`difficulty\` outside the enum, \`answer\` as a string), and the third is valid. The first two trigger retries through the validation loop; the third succeeds; nothing crashes.

\`\`\`python
# robust_quiz_parser.py:课程助教出题解析器——检出非法 JSON 并重试(运行:python3 robust_quiz_parser.py,纯 Python 3 无依赖)
import json
SCHEMA = {   # 期望的出题对象形状(JSON Schema 的简化手写版)
    "required": ["topic", "difficulty", "question", "options", "answer"],
    "types": {"topic": str, "difficulty": str, "question": str, "options": list, "answer": int},
    "enum": {"difficulty": ["easy", "medium", "hard"]},
}
def simulate_model(attempt):   # 模拟「收到反馈后越改越好」的三次输出
    if attempt == 1:   # ① 语法非法:用了单引号,还裹着 \`\`\`json 围栏
        return "\`\`\`json\\n{'topic': '外键', 'difficulty': 'easy', 'question': '外键的作用是?', 'options': ['保证引用完整性', '加速查询'], 'answer': 0}\\n\`\`\`"
    if attempt == 2:   # ② 形状违规:difficulty 不在枚举里,answer 是字符串
        return '{"topic": "索引", "difficulty": "very-hard", "question": "以下哪列适合建索引?", "options": ["性别列", "频繁查询的列"], "answer": "1"}'
    return '{"topic": "事务", "difficulty": "medium", "question": "ACID 中的 C 指什么?", "options": ["一致性", "并发", "缓存"], "answer": 0}'   # ③ 完全合法
def extract_json(text):   # 按首尾花括号截取,围栏与前后散文被天然排除
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("文本中找不到 JSON 对象")
    return text[start:end + 1]
def validate(obj):   # 简化版 schema 校验;生产环境请用 jsonschema 库
    problems = []
    if not isinstance(obj, dict):
        return ["根节点不是 JSON 对象"]
    for key in SCHEMA["required"]:
        if key not in obj:
            problems.append("缺少必填字段:%s" % key)
        elif not isinstance(obj[key], SCHEMA["types"][key]) or (SCHEMA["types"][key] is int and isinstance(obj[key], bool)):   # bool 是 int 的子类,要排除
            problems.append("%s 类型错误,期望 %s" % (key, SCHEMA["types"][key].__name__))
    if "difficulty" in obj and obj["difficulty"] not in SCHEMA["enum"]["difficulty"]:
        problems.append("difficulty 取值不在 %s 中" % SCHEMA["enum"]["difficulty"])
    if "options" in obj and isinstance(obj["options"], list) and len(obj["options"]) < 2:
        problems.append("options 至少要有 2 个选项")
    return problems
def parse_and_validate(text):
    try:
        obj = json.loads(extract_json(text))
    except (ValueError, json.JSONDecodeError) as exc:
        return None, "JSON 解析失败:%s" % exc
    problems = validate(obj)
    if problems:
        return None, "schema 校验失败:" + "; ".join(problems)
    return obj, None
def main():
    for attempt in range(1, 4):   # 初始 1 次 + 最多重试 2 次
        obj, error = parse_and_validate(simulate_model(attempt))
        if obj is not None:
            print("第 %d 次尝试成功,题目:%s[%s],选项:%s" % (attempt, obj["question"], obj["difficulty"], obj["options"]))
            return
        print("第 %d 次尝试失败:%s,错误已拼回提示让模型重出" % (attempt, error))
    print("重试耗尽,降级:把模型原始文本交给人工处理")
    raise SystemExit(1)   # 显式失败,不把坏数据喂给下游
if __name__ == "__main__":
    main()
\`\`\`

Change \`simulate_model\` to return an empty string: the program prints the retries-exhausted message and exits with status 1, rather than raising an unhandled exception or passing bad data downstream.

Troubleshooting follows a few symptoms. A schema reported as unsupported usually means strict-mode rules are unmet; fewer fields help. Frequent retries point to examples that are not isomorphic with the schema. Spiral retry cost calls for capping attempts at two or three with backoff.

The boundary most often missed is the enum: it blocks illegal values but not legal values with the wrong meaning, so labelling a hard question easy is detectable only by business validation such as a difficulty audit. Providers also differ in json_schema support, some offering only json_object. Treat the platform guarantee as an optimisation and local shape validation as the floor.

## Key points

- Structured output has two layers, syntax and shape, and failing either makes a payload undeliverable.
- Prompt requests, JSON mode, Structured Outputs, and function calling form a spectrum of increasing constraint, none of which replaces code-side validation.
- The validation loop parses, checks the schema, retries a bounded number of times, and then degrades explicitly.
- An enum constrains the value range only; semantic correctness requires separate business validation.
`;export{e as default};