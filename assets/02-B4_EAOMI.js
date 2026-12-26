var e=`---
title: 编排者-工作者模式：职责划分与设计要点
date: 2026-09-03
category: ai-basics
summary: 中央编排者在运行时拆解任务、分派 worker 并校验结果；树状职责带来可控性与可观测性，编排者本身可能成为瓶颈。
tags: [ai-agent, multi-agent]
keywords: [编排者-工作者, 任务拆解, 结果 schema, 单一职责, 编排瓶颈]
draft: false
---

学员询问第三章三次练习的成绩及其在班级中的相对水平时，问题包含查找成绩、计算平均分与差距、组织自然语言回答三项工作。若由单一 Agent 顺序完成，第二项产生的数值偏差可能被第三项包装为可信的结论。「编排者-工作者（orchestrator-workers）」模式把这三项工作交由中央编排者拆分、分派、校验与汇编，worker 只承担单一职责。与固定流水线不同，子任务的数量与分配对象由编排者在运行时针对当前输入决定。

本节说明该模式的角色划分与运行结构，分析清晰性、可控性与可观测性的来源，给出 worker 单一职责、结果 schema 明确与编排者掌握下一步三项设计要点，并以检索员、计算员、回答员三个 worker 的实现为例，讨论常见失败模式与适用边界。

## 编排者-工作者模式的职责结构

编排者（orchestrator）承担决策：理解任务、确定拆分方式、评估 worker 返回的结果、决定是否追加一轮以及何时汇总。检索、计算与文本生成等具体工作不在其职责范围内。工作者（worker）承担执行：每个 worker 覆盖一项能力，接收明确的子任务，返回结构化结果，worker 之间不发生横向通信。

与 MetaGPT 的固定角色流水线相比，该模式不预设阶段顺序。产品经理与架构师可以类比为编排职责，工程师与 QA 可以类比为执行职责；区别在于运行时的拆分方式、子任务数量与调度顺序由编排者针对当前输入决定，阶段顺序可以变化。

课程助教的平均分查询展示了这一结构：

\`\`\`text
  学员提问
     │
     ▼
┌──────────────────┐
│   Orchestrator   │  拆任务 / 派发 / 校验 / 汇总（只决策，不执行）
└──────────────────┘
   拆│        拆│         拆│
     ▼         ▼          ▼
┌─────────┐ ┌─────────┐ ┌─────────┐
│Worker 1 │ │Worker 2 │ │Worker 3 │  每个 worker：单一职责，
│ 检索员   │ │ 计算员   │ │ 回答员   │  返回结构化结果，互不通信
└─────────┘ └─────────┘ └─────────┘
    └─────────┬───────────┘
              ▼ 结果汇总
    编排者校验 schema，合成最终答案
\`\`\`

学员询问「第三章三次练习各多少分，平均分在班里是什么水平」时，编排者把问题拆为三步：检索员查询成绩档案，计算员计算平均分与班级差距，回答员把数值组织成学员可以理解的表述。

## 结构优势与模式定位

自由讨论式多 Agent 让多个角色在同一会话中轮流发言，系统缺少固定决策者，发言顺序、轮数与终止条件依赖自发行为。该结构在开放探索中可能产生有价值的观点交换，但责任边界分散，轮数与成本难以预算。

| 维度 | 自由讨论式多 Agent | 编排者-工作者 |
|---|---|---|
| 下一步决策者 | 无固定决策者，依赖自发接话 | 编排者一人，路径唯一 |
| 消息量 | 随角色数近似平方增长，附带无效对话 | 树状：仅编排者与 worker 之间通信 |
| 可控性 | 发言顺序与轮数难以预判 | 支持超时、重试与人工确认节点 |
| 可观测性 | 轨迹分散，难以审计 | 每次派发与返回的输入输出均可记录 |
| 成本 | 难以约束，轮数可能失控 | 受子任务数量限制，接近可预算 |

树状结构把职责写入代码与角色卡，新成员阅读代码即可复述整个流程；编排者是唯一决策点，worker 数量、人工确认节点与重试策略都在一处配置；每次派发与返回都留下输入输出记录，故障能够定位到具体 worker。三项性质来自同一个结构约束：所有信息经编排者中转，协作图保持为树。

| 模式 | 结构 | 强项 | 弱项 |
|---|---|---|---|
| 编排者-工作者 | 中央拆解，树状派发 | 灵活、可控、可观测 | 编排者成本高；拆分错误导致全队偏离 |
| 流水线 | A → B → C 固定接力 | 快速、低成本、稳定 | 僵化；修改流程需要修改代码 |
| 辩论 | 多立场对撞后裁决 | 质量上限高，能够暴露盲点 | 缓慢、昂贵，可能出现相互附和 |

Anthropic 在 Building Effective Agents 中将编排者-工作者列为典型 workflow 模式之一。子任务无法预先枚举、形状随输入变化时选择编排者；子任务顺序固定时流水线成本更低；答案质量依赖多立场核证时考虑辩论。课程助教的任务面较宽但深度有限，答疑、批改、统计与出题都可以拆成查、算、组织等技能组合，编排者模式与此类任务相符。

## 设计要点

### worker 单一职责

单个 worker 只承担一项能力：检索员只查询、不计算；计算员只计算、不查询；回答员只组织语言。判定标准可以简化为：worker 的职责声明能否在一句话内说完且不包含「以及」。职责单一带来三项收益：system prompt 更短且聚焦；工具集保持最小，检索员不需要计算器；故障出现时，候选原因集中在单个 worker。

### 结构化结果与 schema 校验

worker 之间以结构化结果交接，例如 \`{"ok": true, "scores": [85, 90, 78]}\`。编排者在代码层校验字段，字段缺失或 \`ok=false\` 时立即报错，不将判断交给下游模型。该约定也是 Agent 间通信的基础：先确定数据形状，再讨论传输方式与重试策略。示例中的 \`require()\` 实现最小 schema 校验，使失败在来源处暴露。

### 编排者的决策职责

编排者不仅执行任务列表，还要决定子任务数量、分派对象、失败后的重试或替换、结果不足时是否追加一轮以及汇总时机。代码示例把这些决策写成规则以便离线运行，实际系统由编排者通过模型调用完成。由于拆分方向决定所有 worker 的工作对象，编排者的提示词是全系统影响最大的组件；其角色卡需要独立进行迭代与评测。

## 实现示例：三个 worker 的编排

\`\`\`python
# orchestrator_workers.py：课程助教「编排者-工作者」示例
# 检索员 + 计算员 + 回答员三个 worker 协作完成「查 + 算 + 答」（离线可运行）
# 真实场景：每个 worker 的 run() 内部替换为一次带专属 system prompt 的模型调用，
# 编排者的 plan() 替换为一次模型拆解调用。

CLASS_AVG = 86.0                     # 第三章班级平均分（教学统计）
DISPLAY = {"xiaoming": "小明", "xiaohong": "小红"}   # 学员档案的显示名


class Retriever:
    """检索员：单一职责——只查询，不计算。成绩来自长期档案（此处用 dict 模拟）"""

    name = "retriever"

    def __init__(self):
        self.grades = {              # {学员: 第三章三次练习成绩}
            "xiaoming": [85, 90, 78],
            "xiaohong": [92, 88, 95],
        }

    def run(self, payload):
        learner = payload["learner_id"]
        scores = self.grades.get(learner)
        if scores is None:
            return {"ok": False, "error": "档案查无此学员：%s" % learner}
        return {"ok": True, "scores": scores, "learner_id": learner}

class Calculator:
    """计算员：单一职责——只计算，不查询"""

    name = "calculator"

    def run(self, payload):
        scores = payload["scores"]
        avg = sum(scores) / len(scores)
        gap = avg - CLASS_AVG
        return {"ok": True, "avg": round(avg, 1), "gap": round(gap, 1)}

class Answerer:
    """回答员：单一职责——只组织语言。真实场景在此调用 LLM 生成个性化评语"""

    name = "answerer"

    def run(self, payload):
        name = DISPLAY[payload["learner_id"]]
        avg, gap = payload["avg"], payload["gap"]
        trend = "高于" if gap >= 0 else "低于"
        return {"ok": True,
                "answer": ("%s：第三章三次练习的平均分是 %s 分，"
                           "%s班级平均分（%s 分）。" % (name, avg, trend, CLASS_AVG))}

def require(result, keys):
    """结果 schema 校验：ok=False 或缺字段时立即抛错，使失败在源头暴露、不级联"""
    if not result.get("ok"):
        raise RuntimeError("worker 失败：%s" % result.get("error", "未知原因"))
    missing = [k for k in keys if k not in result]
    if missing:
        raise RuntimeError("worker 返回缺字段：%s" % missing)
    return result

class Orchestrator:
    """编排者：拆任务 -> 按序派发 -> 校验 schema -> 汇总交付"""

    REQUIRED = {"retriever": ("scores",),
                "calculator": ("avg", "gap"),
                "answerer": ("answer",)}

    def __init__(self):
        self.workers = {"retriever": Retriever(),
                        "calculator": Calculator(),
                        "answerer": Answerer()}

    def plan(self, question):
        # 真实场景：此处是编排者的一次模型调用，现场决定拆分数量与派发对象；
        # 示例用规则固定三步，便于离线运行并逐行观察轨迹。
        learner = "xiaoming" if "我" in question else "xiaohong"
        return [("retriever", {"learner_id": learner}),
                ("calculator", {}),
                ("answerer", {})]

    def run(self, question):
        print("== 学员提问 ==\\n%s\\n" % question)
        carried = {}
        for name, payload in self.plan(question):
            payload.update(carried)          # 上游结果作为本步输入，链式传递
            print("-- 编排者派发给 [%s] --" % name)
            out = require(self.workers[name].run(payload), self.REQUIRED[name])
            carried.update(out)              # 收集本步结果，供下游使用
            print("   返回：%s\\n" % out)
        print("== 编排者汇总，交付学员 ==")
        return carried["answer"]

if __name__ == "__main__":
    team = Orchestrator()
    answer = team.run("老师，我第三章的三次练习各多少分，平均分在班里是什么水平")
    print(answer)

    print("\\n--- 排错演示：未知学员，失败在源头暴露、不级联 ---")
    try:
        require(Retriever().run({"learner_id": "nobody"}), ("scores",))
    except RuntimeError as err:
        print("捕获到源头失败：%s" % err)
\`\`\`

示例代码中 \`plan()\` 是编排者智能的占位，规则替代了模型调用；\`require()\` 位于每个结果的消费边界，对 \`ok\` 字段与必需字段做检查，错误在源头抛出；\`carried\` 是上游结果进入下游输入的通道，串行链路依赖该字典传递上下文，worker 之间不发生直接调用。末尾的排错演示查询不存在的学员，检索员返回 \`ok=false\`，\`require()\` 立即抛出异常并打印错误信息，避免该缺失传播为平均分 \`None\`。替换为真实模型时只需改写各 worker 的 \`run()\` 内部与编排者的 \`plan()\`，协作骨架保持不变。

## 失败模式与适用边界

| 症状 | 原因 | 处理 |
|---|---|---|
| 全队结果正确但最终答案错误 | 编排者拆分错误，例如把小红的问题查成小明 | 在编排者角色卡中确认主语与意图；关键节点保留人工抽查 |
| worker 返回缺字段 | worker 未按 schema 输出 | 依据 \`require()\` 报告的字段名回改对应 worker 的提示词或代码 |
| 计算员查询档案并引入错误 | worker 越界承担其他职责 | 单一职责审查；回收计算员的检索工具 |
| 短问答延迟明显增加 | 编排者与多个 worker 产生多次串行模型调用 | 短问答交由单 Agent 完成；仅在长任务上拆分 |
| 编排者成为唯一瓶颈 | 所有决策经过编排者，串行且成本高 | 固定形状降级为流水线；编排者使用更强模型、worker 使用更低成本模型 |
| worker 长时间不返回 | 缺少超时机制 | 为每次派发设置超时与重试上限 |

最常见的失败是拆分错误：学员询问小红，编排者却查询小明，三个 worker 都正确执行但答案仍然错误。对策是在编排者角色卡中增加主语与意图确认，并在关键节点保留人工抽查。第二类是 worker 越界，例如计算员自行查询档案并引入错误；单一职责审查可以从结构上消除该问题，因为计算员不应持有检索工具。第三类是编排者瓶颈：所有决策串行通过编排者，编排者加三个 worker 至少产生四次模型调用，短问答的延迟会明显增加，这类任务应直接由单 Agent 完成。另外两项工程问题是缺少超时与结果字段未固定：前者需要为每次派发设置超时与重试上限，后者依据 \`require()\` 报告的字段回改对应 worker。

该模式适用于技能组合型任务，检索、计算与文本组织的边界清晰且工具不重叠；需要反复对抗观点的任务，以及输入形状完全固定的批量任务，分别已有辩论与流水线等更合适的结构。

## 要点

- 编排者在运行时决定子任务数量与分派对象，worker 只执行单一职责并返回结构化结果。
- 树状通信结构带来清晰、可控与可观测三项性质，所有横向信息经编排者中转。
- 设计要点包括 worker 单一职责、结果 schema 明确与编排者掌握下一步决策。
- 常见失败为拆分错误、worker 越界、编排者瓶颈，以及超时与 schema 缺失。
- 模式选择取决于输入形状：固定形状优先流水线，开放形状使用编排者。
`;export{e as default};