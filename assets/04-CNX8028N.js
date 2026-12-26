var e=`---
title: 结构化输出约束：语法、形状与校验闭环
date: 2026-09-03
category: ai-basics
summary: 结构化输出是模型与下游代码的接口协议。本节比较四类约束手段，并给出解析、校验、重试与降级的闭环实现。
tags: [ai-agent, prompt-engineering]
keywords: [结构化输出, JSON Schema, 校验闭环, 函数调用, 失败降级]
draft: false
---

结构化输出（structured output）是模型按预定义模式返回机器可读数据的约定，使下游代码能够直接解析、校验与存储。在课程助教场景中，一道题需要写入题库，批改结果需要回写成绩表，检索参数需要交给工具，这些消费方都是确定性代码，只接受形状确定的数据。模型本身是概率采样器，其输出只在多数情况下恰好符合约定格式，因此格式必须被提升为代码可以强制执行的协议，而不能停留在提示中的措辞要求。本节讨论结构化输出的两层含义、四类约束手段，以及由解析、校验、重试与降级构成的闭环。

## 语法合法与形状合规

结构化输出的目标是把自由文本替换为代码可直接消费的数据，实践中通常使用 JSON，并以 JSON Schema 固定字段名、类型与取值集合。所谓「结构化」包含两层，任何一层不满足都不能交付：语法层要求输出是合法 JSON，能够被 \`json.loads\` 解析；形状层要求键齐全、类型正确、枚举取值合法。课程助教出一道题的约定大致如下。

\`\`\`json
{
  "topic": "外键", "difficulty": "easy",
  "question": "外键的作用是?",
  "options": ["保证引用完整性", "加速查询"], "answer": 0
}
\`\`\`

\`answer\` 保存正确选项的下标，判分代码依赖该值完成比对。字段名称、下标起点与取值含义都属于协议内容，这正是「下游是代码」的具体含义：模型自称输出的是 JSON 并不构成保证。

缺少约束时的失败方式可以归纳为四类：

| 失约方式 | 助教场景中的表现 |
|---|---|
| 散文包裹 JSON | 「好的！题目如下：{…} 这题难吗？」导致解析直接抛出异常 |
| 字段名漂移 | 今天使用 \`answer\`，明天改用 \`correct_index\`，入库与判分全部失配 |
| 类型漂移 | \`answer\` 返回字符串 \`"1"\`，整数比较随之失效 |
| 概率性失约 | 只保证语法的 JSON mode 实测合规率约为 95%–98%，百万次请求仍有数万份坏数据 |

概率性失约最值得关注。95% 听起来足够高，但失败模式不可预测，也无法在提示中穷举；而下游代码是确定性的，一份坏数据就可能中断入库、判分或路由。

## 四类约束手段

最弱的一层是在提示中提出要求：在 system prompt 中加入「只输出 JSON 对象，不要解释，不要 markdown 围栏」。该方式成本为零，适用于任何模型，但语法与形状均无保证，只适合原型与非关键路径。

平台级手段是 \`response_format\`。JSON mode（\`response_format={"type": "json_object"}\`）保证输出为合法 JSON，不保证形状，且提示中必须出现 json 字样。更强的 Structured Outputs（OpenAI 自 2024 年 8 月起提供）通过 json_schema 传入模式并启用 strict，平台将模式编译进解码器，在采样时逐 token 屏蔽非法输出，官方称在支持的模型上形状符合率达到 100%。其代价是 strict 模式约束较多：每个对象都要声明 \`additionalProperties: false\`，所有键都必须列入 required；响应返回后还需先检查 \`message.refusal\`，模型拒答时 content 为空。

第三类手段约束的是行动，即函数调用（function calling）。请求中声明 tools，每个工具的 \`parameters\` 都是一份 JSON Schema，模型只能在已声明的工具名与参数范围内选择，返回结构化的 \`tool_calls\`，参数位于 \`function.arguments\` 中，仍是字符串，需要再解析一次。官方指引对两者有明确分工：调用工具使用 function calling，交付数据使用 structured outputs。

| 手段 | 约束发生位置 | 语法保证 | 形状保证 | 适用场景 |
|---|---|---|---|---|
| 提示要求 JSON | 提示词 | 无 | 无 | 原型、非关键路径 |
| JSON mode | 平台解码 | 有 | 无 | 仅需合法 JSON |
| Structured Outputs | 平台解码 | 有 | 有 | 模型交付结构化数据 |
| function calling | 平台解码与行动声明 | 有 | 参数级 | 模型需要调用工具 |

约束强度从软到硬递增，但返回物始终是文本或对象，代码侧的校验一步也不能省略。

## 校验闭环与失败降级

平台保证无法覆盖至少三类失败：拒答（refusal，content 为空）、截断（\`finish_reason\` 为 length，JSON 只生成一半）与语义错误（枚举值合法但内容不符，例如把难题标记为 easy）。因此闭环需要自行搭建，共五步：调用后检查 refusal 与 finish_reason；清理围栏与散文后执行 \`json.loads\`；按模式校验键、类型与枚举；失败时把错误原文拼回提示并限次重试；重试耗尽后显式降级，例如转交人工处理或更换提问方式，绝不把坏数据交给下游。

一个实用的心智模型是：模型输出与用户输入、网页抓取处于同一信任等级，都属于不可信内容。信任来自代码校验，而非模型承诺。这一判断在上下文拼装与提示注入两节中会反复出现。

## 解析器实现

下面的解析器模拟出题模型的连续三次输出：第一次语法非法（单引号与代码围栏），第二次形状违规（\`difficulty\` 不在枚举内，\`answer\` 为字符串），第三次完全合法。前两次被检出并触发重试，第三次成功，全程不崩溃。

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

将 \`simulate_model\` 改为返回空字符串，程序会打印「重试耗尽」并以退出码 1 结束，而不是抛出未处理异常或把坏数据传给下游，这正是失败应有的行为。

排错时可对照常见症状。模式报「不支持」，通常是 strict 规则未满足，字段应尽量精简；解析器频繁重试，应先检查示例与模式是否同构，示例格式与模式不一致时模型无从模仿；重试成本失控，则把次数限制在 2–3 次并加入退避。

最常被忽略的是枚举的边界：它能挡住非法取值，挡不住「取值合法但语义错误」。把难题标成 easy 只有业务校验（例如难度抽检）才能发现。此外，各供应商与自部署模型对 json_schema 的支持并不一致，有的仅提供 json_object，因此应把平台保证视为优化项，把本地形状校验视为底线。

## 要点

- 结构化输出包含语法与形状两层要求，任何一层失败都不能交付。
- 提示要求、JSON mode、Structured Outputs 与函数调用构成从软到硬的约束谱系，均不能替代代码侧校验。
- 校验闭环依次执行解析、模式校验、限次重试与显式降级，拒绝将坏数据交给下游。
- 枚举只能约束取值范围，语义正确性需要额外的业务校验。
- 平台保证应视为优化项，本地形状校验是必须保留的底线。
`;export{e as default};