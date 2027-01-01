var e=`---
title: 工具定义与参数校验：选型依据与执行前防线
date: 2026-09-03
category: ai-basics
summary: 工具定义由名字、描述与参数 schema 构成；描述决定选型，schema 仅约束形状，应用侧校验负责拦截越界与缺失参数。
tags: [ai-agent, tool-use, tool-definition]
keywords: [工具定义, 工具描述, JSON Schema, 参数校验, strict 模式]
draft: false
---

工具定义是函数调用中模型与应用之间的契约，包含名字、描述与参数 JSON schema 三个要素。名字用于区分与分发，描述决定模型能否在候选工具中选中正确项，schema 规定参数的形状与字段。三者分工不同，任何一项缺失都会在下游以选型错误或参数错误的形式暴露。

在本章讨论的实现中，\`search_course\` 与 \`calculate_score\` 对模型而言只是两个字符串，模型无法从名称推断用途；唯一承载「该工具做什么、何时使用」的是描述。描述质量因此直接决定选型，schema 的约束有限，而参数的类型、范围与跨字段关系最终仍须由应用在执行前检查。

## 工具的构成要素

在函数调用中，一个工具是名字、描述与参数 schema 的打包：

\`\`\`json
{
  "type": "function",
  "function": {
    "name": "search_course",
    "description": "按模块编号检索课程目录，返回模块主题与章节清单",
    "parameters": {
      "type": "object",
      "properties": {
        "module_id": {
          "type": "string",
          "description": "课程模块编号，例如 3.10.2.4"
        }
      },
      "required": ["module_id"]
    }
  }
}
\`\`\`

三者的职责边界清晰。名字是调用与分发的唯一标识，须与真实函数一一对应，其作用限于区分；描述是供模型阅读的说明，决定工具能否被正确选中；参数 schema 是双端契约，模型按它生成参数，应用按它校验参数。

| 要素 | 读取方 | 作用 |
|---|---|---|
| 名字 | 应用与模型 | 调用与分发的唯一标识 |
| 描述 | 模型 | 选型时读取的用途说明 |
| 参数 schema | 模型与应用 | 生成与校验的共同依据 |

## 描述对选型的作用

模型选择工具的过程，是将当前问题与工具清单进行匹配：逐条读取描述，选出最能解决该问题的一项。schema 约束参数形状，名字提供标识，只有描述承载「用途与适用条件」。

描述含糊会在选型阶段立即产生后果。若 \`calculate_score\` 的描述仅写作「处理分数」，模型可能不调用该工具，也可能把计算问题交给 \`search_course\`，随后依据课程目录作答。两种结果都不是参数错误，而是选型错误。

| 低质量描述 | 高质量描述 | 实际表现 |
|---|---|---|
| 「处理分数」 | 「计算成绩：按权重折算分数并给出等级；学员询问分数、加权或等级时使用」 | 前者不调用或选错；后者触发条件明确 |
| 「查课程」 | 「按模块编号检索课程目录，返回主题与章节清单；学员询问某模块内容时使用」 | 前者会抢占资料检索问题；后者边界清晰 |
| 「搜索资料」 | 「在课程资料库做关键词检索，返回匹配片段与出处；学员询问概念定义或原理细节时使用」 | 前者与查课程混用；后者只处理知识性问题 |

描述写作有三项可操作的准则：明确触发条件与返回内容；避免以「处理」「管理」「获取」等通用动词开头，这类表述会覆盖相邻工具的适用问题；相邻工具的描述须写明边界，课程目录与资料片段属于不同数据源，边界不清时模型只能凭字面猜测。

在描述中加入参数示例是成本较低的做法。一句「例如 \`{\\"module_id\\": \\"31024\\"}\`」通常比多行形容词更能让模型首次就填入正确形状，因为它给出的是具体实例而非抽象要求。

## schema 的约束性质

普通模式下，schema 属于软约束。模型被训练为尽量输出合法 JSON，但没有机制保证取值落在指定的语义范围内。strict 模式在解码阶段强制输出符合 schema，但它保证的仍是形状：\`score: 150\` 在类型与结构上完全合法，在业务上却不成立。

模型不共享应用的领域知识，不知道分数上限为 100，也不知道一门课程只有三个模块。参数越界轻则产生无意义的计算结果，重则触发真实副作用，例如删除数据、提交订单或发送消息。因此需要双端校验：schema 把生成引向正确形状，应用在执行前完成语义检查。

## 应用侧校验的实现

\`\`\`python
# validators.py —— 参数校验：类型、必填、范围；不通过时返回可读错误
import json

TOOL_RULES = {
    "calculate_score": {
        "required": ["score"],
        "types": {"score": (int, float)},
        "range": {"score": (0, 100)},
    },
    "search_material": {
        "required": ["keyword"],
        "types": {"keyword": str, "top_k": int},
        "range": {"top_k": (1, 5)},
    },
}


def check_args(name: str, raw_args: str) -> tuple:
    """返回 (ok, message)；message 面向模型，给出可修正的错误说明。"""
    try:
        args = json.loads(raw_args)
    except json.JSONDecodeError as err:
        return False, f"arguments 不是合法 JSON：{err}"
    rules = TOOL_RULES.get(name)
    if rules is None:
        return False, f"未知工具：{name}"
    for field in rules["required"]:
        if field not in args:
            return False, f"缺少必填参数：{field}"
    for field, field_type in rules["types"].items():
        if field in args and not isinstance(args[field], field_type):
            return False, f"参数 {field} 类型应为 {field_type.__name__}"
    for field, (low, high) in rules["range"].items():
        if field in args and not low <= args[field] <= high:
            return False, f"参数 {field} 超出范围 [{low}, {high}]"
    return True, "ok"
\`\`\`

校验失败时不应让程序直接终止，而应把可读错误回填给模型。「分数应在 0~100 之间」比「非法参数」更有效：前者提供修正方向，后者只会导致模型重复同一错误。

常用约束字段包括类型、必填、枚举、范围、数组元素类型，以及 \`additionalProperties: false\`。最后一项在 strict 模式下为必需项，用于阻止模型加入未定义的参数。

## 校验的适用边界

schema 无法表达跨字段依赖。「附加分不能超过卷面分的一半」这类关系只能写入校验函数。描述与 schema 也必须同步维护：描述声明接受 \`top_k\` 而 schema 未定义该字段时，模型生成的相关参数会被应用自身拦截，浪费一轮调用。

工具清单过长或描述过于冗长时，模型对单条描述的注意力会被稀释。同一领域的工具数量增加后，应考虑合并或分组，而非将大量描述同时放入请求。

校验层不能替代权限层。校验处理「参数是否正确」，权限处理「调用是否允许」。对 \`score\` 的校验再严格，也无法阻止一次本不应发生的调用；工具返回的内容同样应按不可信输入处理。

排错时可参考以下现象：模型反复选择同一工具，通常源于描述过宽，应缩小范围并写明触发条件；校验报错而模型未修正，通常是错误信息缺少合法范围；strict 模式拒绝 schema，常见原因是缺少 \`additionalProperties: false\` 或存在未列入 \`required\` 的属性；怀疑问题出在选型而非生成时，可用 \`tool_choice\` 指定工具名做对照。校验函数本身也需要测试，规则完整但分支遗漏时，防线仍然失效。

## 要点

- 工具由名字、描述与参数 schema 构成，三者分别负责标识、选型与形状。
- 描述决定选型质量，应写明触发条件、返回内容与相邻工具的边界。
- schema 与 strict 模式保证结构合法，不保证语义与业务范围。
- 应用侧校验覆盖类型、必填、范围与跨字段关系，错误信息须可供模型修正。
- 校验与权限、审计属于不同层次，工具返回内容按不可信输入处理。
`;export{e as default};