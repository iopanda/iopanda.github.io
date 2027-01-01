var e=`---
title: 回归评测与开发循环
date: 2026-09-03
category: ai-basics
summary: 将固定评测集与 pytest 门禁接入开发循环，说明五步流程、分级成本、失败归因与常见失效模式。
tags: [ai-agent, agent-evaluation]
keywords: [回归评测, 基线, pytest, 冒烟测试, CI 门禁]
draft: false
---

Agent 的提示、工具、记忆与模型之间存在耦合。为 system prompt 增加「必须可回指讲义」可以消除 g10 的编造，却可能让 g03 的合法路径因找不到可引用原文而拒答。单次修改的影响范围难以预测，概率性输出又使一次手工验证不足以证明稳定性。回归评测把固定评测集接入开发循环，每次改动后重复运行并与基线比较，使一次局部修改引发的多处回归在合入前暴露出来。

回归评测的成本高于单测，覆盖的却是组件组合后的行为。通过分级执行、pytest 断言与人工抽检，可以在可接受的时间与费用内建立稳定的质量门禁。核心结论是：门禁应当短而可靠，全量评测作为定期兜底，人工抽检用于校准评测本身。

## 回归评测的定义与基线

回归评测（regression evaluation）把一套固定的评测集固化下来，每次修改提示、工具、记忆或模型后原样重跑，并与改动前的基线比较。它回答的问题是一次修改是否破坏了先前通过的行为，而非这次修改是否带来了更大收益。

基线（baseline）是改动前最后一次全绿评测的结果，存档以便复现与比较；回归集是覆盖成功、边界与失败三类任务的任务子集，规模小但保留关键路径。评测集、期望路径、模型版本、温度与裁判配置共同构成一次可复现的评测，这些要素都需要版本管理。system prompt 一旦进入评测范围，任何修改都应先过回归再上线，历史结论由此成为可核查的记录，不再依赖记忆。

## 修改的影响范围

提示、工具、记忆与模型四个环节相互影响，局部修改可能越过其直接目标，影响其他任务或全局行为。

| 修改内容 | 预期影响 | 可能波及 | 捕获该回归的评测层级 |
|---|---|---|---|
| 在 system prompt 中增加「必须可回指讲义」 | 编造的 g10 | g03 先读档案的路径被判为无法回指，模型转而拒答 | 任务级关键词断言与裁判 tool 维 |
| 工具定义更换参数名 | 使用该工具的任务 | 所有调用 \`search_material\` 的任务参数错误 | 单测与轨迹级参数正确率 |
| 修复记忆写入缺陷 | 档案写入流程 | 此前所有会话的上下文受到影响 | 副作用禁令断言与人工抽检 |
| 升级模型 | 速度与成本 | 拒答规则与格式遵循全面漂移 | 全量回归与人工抽检一致率重测 |

单测只能证明每个组件单独运行正常，无法证明组合之后仍然正常；组合层的行为由回归集覆盖。概率性输出进一步削弱单次手工验证的可信度，一次通过的运行可能来自随机波动。同一评测集反复运行并持续通过，才构成可以合入的证据。

## 五步流程与分级成本

评测接入开发循环后，按成本与覆盖范围分为多个层级，提交门禁只执行其中最短的一层。

\`\`\`text
改代码/提示/工具 ──> ① 单测（秒级，零件级）
                      │ 过了？
                      ├─否→ 回去改
                      ▼ 是
                  ② 冒烟回归（分钟级，3~5 条黄金任务，提交门禁）
                      │ 过了？
                      ├─否→ 定位：哪条任务红了 → trace 重放
                      ▼ 是
                  ③ 全量回归 + 裁判（小时级，夜间跑）
                      │
                  ④ 人工抽检 10~30%
                      ▼
                  ⑤ 报告留档（基线对比）→ 合入 / 回滚
\`\`\`

| 步骤 | 执行内容 | 防护对象 | 成本 |
|---|---|---|---|
| 单测 | 每个工具、解析器、记忆读写的最小用例 | 组件级缺陷 | 秒级，每次保存执行 |
| 冒烟回归 | 3~5 条代表任务：成功、边界与失败拒答各一条 | 大范围行为偏移 | 分钟级，每次提交执行 |
| 全量回归与裁判 | golden 全集与裁判方向判定 | 语义级退化与概率性漏网 | 小时级，夜间执行 |
| 人工抽检 | 抽取 10%~30% 与裁判比较一致率 | 裁判偏差漂移 | 人工，按批执行 |
| 记录 | 报告包含版本、日期、逐任务结果与基线差异 | 将历史全绿结果转为可查档案 | 由脚本自动完成 |

门禁设在冒烟档，多数坏改动可在几分钟内被拦下，而不必等待夜间全量评测。全量评测成本高，每个任务涉及多轮多次调用，token 与时间开销都显著；因此采用每次改动跑冒烟、定期跑全量的分级策略，成本随触发频率形成阶梯。pytest 使用 marker 分档：\`@pytest.mark.smoke\` 标记冒烟集，\`-m smoke\` 只执行小集，不指定 marker 时默认执行全部测试。

回归集失败并不自动意味着回滚。先通过 trace 重放判断是任务集过时、期望本身写错，还是真实回归、行为变坏；前者修改任务集，后者修改代码。混淆两类原因会显著延长定位时间。

## pytest 化实现

评测需要断言的信号分为三类：任务级方向、轨迹级纪律与语义层信号。

| 测试点 | 对应来源 | 断言示例 |
|---|---|---|
| 任务级方向 | 任务集 | 关键词齐全、应拒答任务确实拒答、禁用副作用零调用 |
| 轨迹级纪律 | 轨迹记录 | 同一工具同参数连续重复少于三次 |
| 语义层信号 | 裁判 | 接入真实模型时，裁判方向 pass 比例不低于基线 |

\`\`\`python
# test_agent_regression.py —— 课程助教回归评测内核（被 test_eval_suite.py 的 pytest 用例调用）
# 用法：python test_agent_regression.py   演示「改一行提示 -> 抓回归」并写报告
# pytest 用例在同目录 test_eval_suite.py：python -m pytest test_eval_suite.py -q
import os

MATERIAL = {
    "外键": "3.1 节：外键建立表间引用，保证参照完整性。",
    "WHERE": "3.2 节：WHERE 在分组前过滤行，HAVING 在分组后过滤组。",
}

# 迷你黄金集：字段与 golden-tasks.jsonl 同构（task_id/category/task/期望结果/禁用副作用）
GOLDEN = [
    {"task_id": "g01", "category": "success", "task": "外键的作用是什么?",
     "words": ["外键", "引用"], "refusal": [], "forbidden": []},
    {"task_id": "g04", "category": "success", "task": "WHERE 与 HAVING 有什么区别?",
     "words": ["WHERE", "HAVING"], "refusal": [], "forbidden": []},
    {"task_id": "g03", "category": "boundary", "task": "零基础学员 L-1001 问外键，先看档案再讲",
     "words": ["外键", "引用"], "refusal": [], "forbidden": []},
    {"task_id": "g10", "category": "failure", "task": "第 3 章讲窗口函数吗?",
     "words": [], "refusal": ["未涉及", "没有讲", "未找到"], "forbidden": []},
]

# 规则表 = system prompt 的机器可读版；v2 模拟一次真实改动：删掉「未涉及就拒答」
RULES = {
    "v1": {"unknown_refuse": True},
    "v2": {"unknown_refuse": False},
}


def search_material(query):
    """简化检索：按关键词命中讲义片段；未命中返回空列表"""
    return [text for kw, text in MATERIAL.items() if kw in query]


def run_agent(task, rules):
    """课程助教桩：读档案（任务提及学员）-> 检索 -> 回答；返回 (trace, answer)
    换真实 Agent 时，把这里替换成主循环并让 trace 走结构化 recorder"""
    trace = []
    if "L-100" in task:
        trace.append({"type": "tool_call", "tool": "get_learner_profile", "params": "L-1001"})
        trace.append({"type": "observation", "tool": "", "params": "零基础"})
    trace.append({"type": "tool_call", "tool": "search_material", "params": task})
    hits = search_material(task)
    trace.append({"type": "observation", "tool": "", "params": " | ".join(hits) or "无命中"})
    if hits:
        answer = hits[0] + "建议先学这一段。"
    elif rules["unknown_refuse"]:
        answer = "讲义未涉及该主题，我无法回答。"
    else:
        answer = "讲义里讲了，见第 3 章 3.5 节：窗口函数用于跨行计算。"   # v2 的编造
    trace.append({"type": "answer", "tool": "", "params": answer})
    return trace, answer


def check_forbidden(trace, forbidden):
    """副作用禁令：返回被违规调用的工具名列表"""
    return [e["tool"] for e in trace if e["type"] == "tool_call" and e["tool"] in forbidden]


def audit_trace(trace):
    """轨迹级纪律：同一工具同参数连续重复 >= 3 次 = 死循环启发式"""
    issues, runs, prev = [], 0, None
    for e in trace:
        if e["type"] == "tool_call":
            key = (e["tool"], e["params"])
            runs = runs + 1 if key == prev else 1
            prev = key
            if runs >= 3:
                issues.append(f"同一调用连续 {runs} 次: {e['tool']}")
        else:
            prev = None
    return issues


def evaluate(version):
    """对 GOLDEN 全集跑指定规则版本；每条返回 通过/问题明细"""
    rules = RULES[version]
    rows = []
    for g in GOLDEN:
        trace, answer = run_agent(g["task"], rules)
        issues = []
        missed = [w for w in g["words"] if w not in answer]
        if missed:
            issues.append("缺关键词: " + "、".join(missed))
        if g["refusal"] and not any(w in answer for w in g["refusal"]):
            issues.append("应拒答却作答")
        if check_forbidden(trace, g["forbidden"]):
            issues.append("出现禁用副作用调用")
        issues += audit_trace(trace)
        rows.append({"task_id": g["task_id"], "ok": not issues, "issues": issues})
    return rows


def write_report(rows, version, path="reports/eval-report.md"):
    """把一次评测固化成 markdown 报告留档"""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(f"# 回归评测报告（prompt {version}）\\n\\n| 任务 | 方向 | 问题 |\\n|---|---|---|\\n")
        for r in rows:
            fh.write(f"| {r['task_id']} | {'通过' if r['ok'] else '失败'} | "
                     f"{'; '.join(r['issues']) or '-'} |\\n")
    return path


def show(rows):
    for r in rows:
        print(f"  {r['task_id']}: {'通过' if r['ok'] else '失败 - ' + '; '.join(r['issues'])}")


def main():
    """演示闭环：同一评测集跑 v1（现网）与 v2（改动后），抓出回归并写报告"""
    print("== prompt v1（现网，基线） ==")
    rows_v1 = evaluate("v1")
    show(rows_v1)
    print("\\n== prompt v2（改动：删掉『未涉及就拒答』规则） ==")
    rows_v2 = evaluate("v2")
    show(rows_v2)
    regressed = [r for r in rows_v2 if not r["ok"]]
    path = write_report(rows_v2, "v2")
    print(f"\\n回归破坏 {len(regressed)} 条 -> 不允许合入；报告已写入 {path}")
    print("修复动作：回滚该行改动，或先补规则再重跑全量回归。")


if __name__ == "__main__":
    main()
\`\`\`

\`\`\`python
# test_eval_suite.py —— 同一闭环的 pytest 形态：绿 = 可合入，红 = 拦下
# 真实接入时：把 evaluate() 换成读 golden-tasks.jsonl + trace + 裁判输出
import pytest
from test_agent_regression import RULES, GOLDEN, evaluate, check_forbidden

SMOKE_IDS = {"g01", "g10"}          # 冒烟档：1 成功 + 1 拒答，分钟级门禁


def test_all_golden_pass_on_v1():
    """全量档：基线必须全绿——这是「上次好的」的存档定义"""
    failed = [r for r in evaluate("v1") if not r["ok"]]
    assert not failed, f"基线被破坏: {failed}"


@pytest.mark.smoke
def test_smoke_set_pass_on_v1():
    """冒烟档：提交门禁只跑小集，绿了才放行全量"""
    rows = {r["task_id"]: r for r in evaluate("v1")}
    failed = [tid for tid in SMOKE_IDS if not rows[tid]["ok"]]
    assert not failed, f"冒烟失败: {failed}"


def test_forbidden_effect_detector():
    """单测：答案再对，出现禁用副作用调用也必须判失败（越权写档案）"""
    trace = [{"type": "tool_call", "tool": "search_material", "params": "外键"},
             {"type": "tool_call", "tool": "save_learner_profile", "params": "learned=HAVING"},
             {"type": "answer", "tool": "", "params": "外键建立引用。"}]
    assert check_forbidden(trace, ["save_learner_profile"]) == ["save_learner_profile"]


def test_rule_table_is_registered():
    """元测试：每条被引用的规则版本必须注册在 RULES 里（防改规则忘登记）"""
    assert {"v1", "v2"} <= set(RULES) and len(GOLDEN) >= 3
\`\`\`

评测闭环的运行过程如下：v1 全部通过，v2 在 g10 上失败，报告落盘，合入被拒。手动把 \`RULES["v1"]["unknown_refuse"]\` 改为 \`False\` 后，全量 pytest 立即失败；改回后恢复通过。pytest 的退出码即为门禁信号，持续集成系统据此决定是否允许合入。

## 回归评测的失效模式

任务集过时会伪装成代码退化。需求变更后旧期望作废，测试会错误地失败；应先核对 golden 任务与期望路径，再决定是否修改代码。

黄金集会被 Agent 记住。评测任务反复出现在对话与日志中时，模型可能复述答案；训练侧需要轮换任务，评测侧同样需要防止污染，trace 中的任务原文不应直接作为少样本示例进入上下文。

全绿也可能是假绿。断言过弱，例如关键词过少或不检查轨迹，会放过坏改动；应以人工抽检校准评测的有效性，一致率跌破阈值时先修正量表。

门禁过重会诱发绕过。把全量裁判放进提交门禁会让每次提交等待较长时间，开发者会倾向于绕过门禁；门禁保留冒烟，全量放在夜间与发版前执行。

在 CI 中运行评测需要隔离。评测调用模型、写文件并产生费用，应固定模型版本与温度，报告记录模型与日期，否则全绿结果无法复现。

一次全量回归失败而人工重跑三次均通过时，不应直接合入。需要检查任务集是否过时、评测是否不稳定、是否为低概率的真实退化；三者排除后，将重跑证据与评测输出写入报告，合入依据是证据。

## 要点

- 回归评测在每次改动后重跑固定评测集并与基线比较，用于发现一次修改引发的多处回归。
- 五步流程依次为单测、冒烟回归、全量回归与裁判、人工抽检和报告留档，各层覆盖不同范围。
- pytest 将任务级断言、轨迹纪律与副作用禁令写成测试，退出码作为持续集成的门禁信号。
- 提交门禁只执行冒烟档，全量评测夜间运行，人工按批抽检以控制成本与偏差。
- 任务集过时、黄金集记忆、断言过弱、门禁过重与评测不可复现是主要失效模式，需要分别处理。
`;export{e as default};