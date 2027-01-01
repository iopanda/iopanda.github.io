var e=`---
title: 规划评测与预算：指标、实验与成本上限
date: 2026-09-03
category: ai-basics
summary: 从完成率、步数、无效步占比与 token 成本四个指标出发，说明规划模式的对照实验、结果判读与预算上限设定方法。
tags: [ai-agent, planning-reasoning, evaluation]
keywords: [规划评测, 轨迹指标, 控制变量实验, 预算上限, 无效步]
draft: false
---

同一任务分别由 ReAct 与 Plan-and-Execute 完成时，哪一种规划方式更合适，无法仅凭「运行更稳定」的印象判断。规划评测把两种模式放在同一组受控条件下，用任务完成率、步数、无效步占比和 token 成本四项指标量化差异，并据此设定运行期预算。评测与预算承担同一项工作：量化规划所消耗的资源，并把量化结果转化为控制参数。

这组指标与第 05 章的护栏参数直接相连。成本上限、调用次数上限和步数上限都需要基线，而基线来自同一任务在固定条件下的重复运行。

## 指标定义与评测层级

规划评测衡量 Agent 完成任务的轨迹质量，不仅判断任务是否完成（任务级），也判断完成方式与资源消耗（轨迹级）。规划是前文讨论的推理过程，评测则为这部分推理分配可比较的度量。

| 指标 | 度量什么 | 计算方式 | 典型问题 |
|---|---|---|---|
| 任务完成率 | 做成没有（任务级） | 成功次数 ÷ 总运行次数 | 这个方案可靠吗 |
| 平均步数 | 效率（轨迹级） | 各次运行步数的均值 | 是否绕路 |
| 无效步占比 | 动作质量（轨迹级） | 无效动作数 ÷ 总动作数 | 是否在盲目尝试 |
| 成本 | 经济性（轨迹级） | 累计 token 数或折算金额 | 长期是否可负担 |

四个指标分别覆盖可靠性、效率、动作质量与经济性。任务级指标回答成败，轨迹级指标补充过程和成本，单次运行无法提供可靠的完成率。

与单轮回答质量的评测相比，多步轨迹的评测对象从一条回答扩展为整段行动历史。这是 Agent 评测与模型评测的主要区别之一，后续章节会进一步展开。

## 重复运行与成本约束

单次成功可能来自偶然因素。同一任务运行三次，ReAct 可能一次成功、两次失败，单次演示无法暴露这种波动；完成率必须来自多次运行。

修改 prompt 或切换规划模式之后的「感觉变好」同样不可靠。没有固定任务集与固定指标，无法区分真实改进和随机噪声，改动也缺少可追溯的依据。

成本是硬约束。ReAct 每个动作都需要一次完整推理，P&E 每个步骤需要一次执行调用，两种模式的资源消耗结构不同。缺少量化记录时，预算失控会以超时和账单的形式暴露在运行阶段。课程助教团队将 ReAct 替换为 P&E 后认为速度提升，上线后超时率反而上升；由于没有记录步数与 token，无法判断变化发生在哪一环节。评测的作用在于使每一次改动都能由数据支持。

## 控制变量实验与指标口径

实验只允许「规划模式」一个变量变化，任务文本、模型、temperature、工具集与数据快照保持一致。每种模式至少运行三次；样本越大，完成率越可信，方差分析与显著性检验属于后续评测体系的内容。

每次运行记录一条结构化日志：

\`\`\`json
{"mode": "react", "steps": 8, "invalid": 1, "tokens": 9800, "success": true}
\`\`\`

指标口径需要在统计前定义。「一步」在 ReAct 中指一次完整的 Thought → Action → Observation，在 P&E 中指执行器对计划项的一次认领；口径不同，跨模式比较必须使用同一任务和同一记录器。

「无效步」包括解析失败、工具报错（参数错误或文件不存在）以及与目标无关的绕路动作。由瞬时错误触发的一次重试计入有效步，因为重试是处置策略的一部分；同一错误反复出现才计为无效。

成本优先使用 token 数而非金额。同一模型下 token 与金额近似线性相关，且 token 不受计价表调整影响；需要跨模型比较时再折算金额。

## 参考实现与结果判读

下面的工具汇总运行日志，输出指标对比表与结论要点。

\`\`\`python
"""plan_eval.py —— 规划评测小工具：汇总运行日志，输出指标对比表与结论。
记录格式 {"steps","invalid","tokens","success"}；
用法：python3 plan_eval.py [react.json plan_execute.json]，无参数用内置样例。"""
import json
import statistics
import sys

def load_runs(path):
    """读取 JSON 数组格式的运行日志。"""
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)

def metrics(runs):
    """四个核心指标：完成率 / 平均步数 / 无效步占比 / 平均 token 成本。"""
    n = len(runs)
    total_steps = sum(r["steps"] for r in runs)
    return {
        "n": n,
        "done": sum(1 for r in runs if r["success"]),
        "completion": sum(r["success"] for r in runs) / n,
        "avg_steps": statistics.mean(r["steps"] for r in runs),
        "invalid_rate": sum(r["invalid"] for r in runs) / total_steps if total_steps else 0.0,
        "avg_tokens": statistics.mean(r["tokens"] for r in runs),
    }

def show_row(name, m):
    print("| %s | %d/%d = %.0f%% | %.1f | %.0f%% | %.0f |" % (
        name, m["done"], m["n"], m["completion"] * 100,
        m["avg_steps"], m["invalid_rate"] * 100, m["avg_tokens"]))

def conclude(react, pe):
    print("\\n== 结论要点 ==")
    if pe["completion"] > react["completion"]:
        print("- 完成率 P&E 更高：任务可预分解，计划先行更稳")
    elif react["completion"] > pe["completion"]:
        print("- 完成率 ReAct 更高：任务含探索成分，临时决策更灵活")
    else:
        print("- 完成率持平：继续比成本与效率，别只看成功")
    cheaper = "P&E" if pe["avg_tokens"] < react["avg_tokens"] else "ReAct"
    print("- 平均成本：%s 更省（%.0f vs %.0f token）；预算上限建议取均值 × 1.5~2" % (
        cheaper, react["avg_tokens"], pe["avg_tokens"]))
    if react["avg_steps"] > pe["avg_steps"]:
        print("- 平均步数 P&E 更短；无效步占比反映「计划对动作的约束力」")
    else:
        print("- 平均步数 ReAct 更短或相当：计划开销没换来效率，考虑换回 ReAct")

SAMPLE = {   # 内置样例：同一 5 步任务各跑 3 次的模拟日志；真机实验请替换为自己的 JSON
    "react": [
        {"steps": 7, "invalid": 2, "tokens": 9100, "success": True},
        {"steps": 9, "invalid": 1, "tokens": 12300, "success": True},
        {"steps": 12, "invalid": 4, "tokens": 15800, "success": False},
    ],
    "plan_execute": [
        {"steps": 6, "invalid": 0, "tokens": 7400, "success": True},
        {"steps": 6, "invalid": 1, "tokens": 7900, "success": True},
        {"steps": 7, "invalid": 1, "tokens": 8600, "success": True},
    ],
}

def main():
    if len(sys.argv) >= 3:
        data = {"react": load_runs(sys.argv[1]), "plan_execute": load_runs(sys.argv[2])}
    else:
        data = SAMPLE   # 无参数时用样例演示，先把流程跑通再换真数据
    react_m = metrics(data["react"])
    pe_m = metrics(data["plan_execute"])
    print("| 模式 | 完成率 | 平均步数 | 无效步占比 | 平均 token |")
    print("|---|---|---|---|---|")
    show_row("ReAct", react_m)
    show_row("Plan-and-Execute", pe_m)
    conclude(react_m, pe_m)

if __name__ == "__main__":
    main()
\`\`\`

代码的读法有三点。metrics 将多次运行压缩为四个指标，并以成功次数与总次数的比值一并给出完成率，便于人工核对。conclude 按完成率、成本、步数的顺序生成结论，与下方的判读顺序一致。无参数运行时输出内置样例，传入真实日志路径后即可处理实际数据。

结果判读遵循固定顺序：先比较完成率，可靠性优先；完成率相同时比较平均成本；成本接近时再比较平均步数与无效步占比；各项差异都很小时，选择实现更简单的模式。

预算上限从成功轨迹中提取。取成功轨迹成本均值乘以 1.5 到 2 作为运行期成本上限，失败轨迹的成本可作为熔断阈值参考；步数上限使用相同方法。第 05 章护栏中的 max_calls 与 max_tokens 参数即来自这一基线。系数需要结合熔断率调整：取值过紧会频繁中断正常任务，过松则对异常消耗缺乏约束。

## 统计偏差与实验限制

| 症状 | 原因 | 处理 |
|---|---|---|
| 三次结果方差过大 | 样本过小或任务过难 | 增加运行次数，先确认任务稳定，结论限定于当前样本 |
| 两种模式完成率均为 100% | 任务过简单，存在天花板效应 | 增加任务长度或引入失败注入，让步数与成本出现差异 |
| token 数与账单不一致 | 记录口径不同（重试与 Observation 是否计入） | 统一记录器，将重试调用与工具返回计入 |
| 无效步统计不一致 | 定义模糊 | 在报告中先写明判定规则再统计 |
| 评测任务与真实任务脱节 | 样例偏差 | 任务集覆盖查询、计算与资料检索等典型场景 |

这些限制表明，评测结果只对给定的任务分布、模型和记录口径成立。将评测结论外推到真实任务前，需要确认任务分布相近，并保留轨迹日志供复核。

## 要点

- 规划评测同时关注任务完成率与轨迹级指标，包括步数、无效步占比和成本。
- 完成率必须来自多次重复运行，固定任务集与固定指标才能区分改进与噪声。
- 控制变量实验只改变规划模式，并要求两种模式使用同一任务、记录器和口径。
- 结果判读按完成率、成本、步数与无效步占比的顺序进行。
- 预算上限取成功轨迹成本均值的 1.5 到 2 倍，并为失败轨迹保留熔断参考。
`;export{e as default};