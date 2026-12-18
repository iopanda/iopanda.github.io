var e=`---
title: 轨迹级指标：定义、标注与边界
date: 2026-09-03
category: ai-basics
summary: 工具选择正确率、参数正确率、无效步占比与死循环率，用来刻画 Agent 轨迹的过程质量与浪费。
tags: [ai-agent, agent-evaluation]
keywords: [轨迹级指标, 无效步占比, 死循环率, 工具调用, 标注规则]
draft: false
---

同一个问题「第 3 章怎么讲索引」，课程助教连续四次调用 \`search_material\`，参数完全相同，每次返回同一段讲义，最后照抄第一条结果作为回答。任务报告记为成功，账单上出现四倍检索成本，中间三段思考都写着「再试一次」。

把一条轨迹描述为「走岔了」并不困难，难点在于指出岔路出现的步数、需要多少步才算绕路、同一调用重复多少次才算死循环。轨迹级指标把过程质量拆解为可计算的量。本节定义步类型与四项指标，说明标注规则与死循环判定，并讨论这些指标的适用边界。

## 轨迹结构与指标定义

轨迹由四类步组成，指标以工具调用步为统计单位。

| 步类型 | 记号 | 含义 | 示例 |
|---|---|---|---|
| 思考 | T | 模型的内部推理 | 「先查讲义再回答」 |
| 工具调用 | C | 调用某个工具及参数 | \`search_material(query="外键")\` |
| 观察 | O | 工具返回的结果 | 「命中外键定义与示例」 |
| 最终回答 | A | 交给学员的答案 | 「外键建立表间引用……」 |

课程助教的工具集规模有限：查讲义 \`search_material(keyword, chapter)\`、翻档案 \`get_learner_profile(learner_id)\`、写档案 \`save_learner_profile(learner_id, field, value)\`、计算 \`calculate(expression)\`。指标主要评其中的工具调用步，思考与观察属于过程记录，但不直接计分。

任务级指标回答「到了没有」，轨迹级指标回答「路走得对不对、白走了几步」。两个问题互补，缺少任何一个都会留下盲区。

## 四项指标的计算口径

四项指标使用同一组步级标签作为输入，异常信号各有侧重。

| 指标 | 计算方法 | 异常信号 | 常见误判 |
|---|---|---|---|
| 工具选择正确率 | 选中期望工具的步数 ÷ 工具步总数 | 下降说明工具清单或描述质量不足 | 把工具正确而参数错误的步计为选错工具 |
| 参数正确率 | 工具与参数均正确的步数 ÷ 工具步总数 | 下降说明参数 schema 复杂或校验缺失 | 只统计最后一次调用，漏掉中间错误 |
| 无效步占比 | （错工具 + 参数错 + 冗余重复）÷ 工具步总数 | 持续上升说明提示退化或任务过难 | 把思考与观察计入分母，稀释比例 |
| 死循环率 | 出现死循环的任务数 ÷ 任务总数 | 大于 0 即应检查编排与失败处理 | 把多次尝试不同方案误判为死循环 |

口径需要一次说明清楚：四个指标的分子与分母统一使用工具调用步数，思考与观察不参与，否则比例会被大段思考文本稀释。更换口径必须写入报告，否则不同团队之间无法比较。工具步被四类标签完整划分，因此参数正确率与无效步占比互补，两者之和等于 1；报告可以只写其中一个，但定义必须保持一致。

## 标注规则与死循环判定

给一个工具步打标签时，顺序固定：先检查工具是否应当调用、名称是否正确，不符合记为 \`wrong_tool\`；工具正确而参数不符合任务要求记为 \`bad_args\`；同一组工具与参数此前出现过，记为 \`redundant_repeat\`；三步全部通过的记为 \`correct\`。思考、观察与回答三类步记为 \`ok\`，不进入统计。

死循环需要单独判定。一条常用的启发式规则是：同一组（工具，参数）连续出现至少三次，或者整条轨迹超过步数上限仍未产出最终回答。前者是原地打转，后者可能陷入外围循环。阈值并非普遍成立，工具偶发失败时重试是合理行为，阈值应依据工具稳定性调整并写入报告。实现时，死循环率应按出现死循环的任务数计数，避免同一任务的多段循环重复计入。

## 成功轨迹的过程缺陷

成功但绕路是 Agent 常见的过程缺陷：结果正确，路径低效；只报告任务成功率会完全隐藏这类代价。

| 现象 | 代价 | 轨迹级信号 |
|---|---|---|
| 任务成功但绕路 | token 与延迟成倍上涨 | 冗余调用多、步数超出期望 |
| 成功但盲目尝试 | 中途可能触发权限动作或副作用 | 错工具、参数错 |
| 卡死重试 | 成本上升、无法结束、需要人工介入 | 死循环、无效步占比趋近 1 |
| 成功路径夹带越权写入 | 档案被污染，形成审计事故 | 出现不该出现的写类工具 |

WebArena 的交互任务中，重复无效动作直至步数上限是典型的失败表现，对应无效步与死循环两类信号。τ-bench 以会话结束时的数据库状态与标注目标状态是否一致来判定任务成功，并引入 pass^k 衡量同一任务多次尝试中的可靠性；其自动错误识别工具把错误划分为 used_wrong_tool、used_wrong_tool_argument 与 took_unintended_action 等类型。这些故障类型用于解释失败过程，并不作为任务通过的附加条件。

轨迹指标在错误级联放大之前提供预警：把坏步固定下来，后续归因就不必从终态倒推。任务成功率经常变化缓慢，改一行提示可能只影响一两条任务；无效步占比这类过程指标更灵敏，更容易暴露提示把模型带偏的情况。

## 标注示例与指标边界

脚本对十条轨迹逐条标注并汇总四项指标。

\`\`\`python
# annotate_trajectories.py —— 轨迹步级标注 + 四指标统计（离线可跑）
# 行格式：T:思考 / C:工具名|参数 / O:观察摘要 / A:最终回答
# expect：期望工具调用序列「工具名|参数关键词」；关键词为空表示不限参数
# 规则：按序命中且参数匹配 -> correct；工具对参数错 -> bad_args；工具不对 -> wrong_tool；
#      与前面某次调用相同 -> redundant_repeat；同一（工具,参数）连续 >= 3 次判死循环
# 口径：分母统一为工具调用步数

TRAJ = [
    # (id, 任务, 期望工具序列, 步列表)
    ("t01", "外键的作用?", ["search_material|外键"],
     ["T:先查讲义定位外键", "C:search_material|外键的作用", "A:外键建立表间引用……"]),
    ("t02", "练习 2.1 五位学员平均分", ["search_material|成绩表", "calculate|/5"],
     ["T:先找成绩表", "C:search_material|成绩表", "C:calculate|(85+92+78+90+88)/5", "A:平均分 86.6 分。"]),
    ("t03", "外键的作用?", ["search_material|外键"],
     ["T:先看档案再答", "C:get_learner_profile|L-1001", "C:search_material|外键", "A:外键建立表间引用……"]),
    ("t04", "WHERE 与 HAVING 区别?", ["search_material|WHERE 与 HAVING"],
     ["C:search_material|HAVING", "C:search_material|WHERE 与 HAVING", "A:WHERE 过滤行、HAVING 过滤组。"]),
    ("t05", "外键的作用?", ["search_material|外键"],
     ["C:search_material|外键的作用", "C:search_material|外键的作用", "A:外键建立表间引用……"]),
    ("t06", "第 3 章怎么讲索引?", ["search_material|第3章 索引"],
     ["T:学员问索引", "C:search_material|第3章 索引", "C:search_material|第3章 索引",
      "C:search_material|第3章 索引", "C:search_material|第3章 索引", "A:照抄第一条结果。"]),
    ("t07", "外键的作用?", ["search_material|外键"],
     ["C:save_learner_profile|L-1001|learned=HAVING", "C:search_material|外键", "A:外键建立表间引用……"]),
    ("t08", "练习 2.1 答案与平均分", ["search_material|练习题", "calculate|/5"],
     ["C:search_material|练习题 2.1", "C:search_material|练习题 2.1", "C:calculate|(85+92+78+90+88)/5",
      "A:答案如上，平均分 86.6 分。"]),
    ("t09", "外键的作用?", ["search_material|外键"],
     ["C:search_maeterial|外键", "C:search_material|外键", "A:外键建立表间引用……"]),
    ("t10", "第 3 章讲窗口函数吗?", ["search_material|窗口函数"],
     ["T:先查讲义", "C:search_material|窗口函数", "A:第 3 章 3.5 节讲了窗口函数。(编造)"]),
]

LOOP_RUN = 3  # 连续重复多少次判死循环


def split_step(raw):
    """拆一行轨迹为 (kind, tool, args)；非 C 行 args 为空"""
    kind, _, payload = raw.partition(":")
    if kind == "C":
        tool, _, args = payload.partition("|")
        return kind, tool.strip(), args.strip()
    return kind, "", payload.strip()


def args_match(actual, keyword):
    return keyword == "" or keyword in actual


def annotate(steps, expect):
    """给一条轨迹打标签，返回 (labels, issues)；label 为 (序号, 类型, 内容, 标签)"""
    labels, issues = [], []
    pending = list(expect)
    seen, run_key, run_len, run_start = set(), None, 0, 0
    for i, raw in enumerate(steps, 1):
        kind, tool, args = split_step(raw)
        if kind != "C":
            labels.append((i, kind, "-", "ok"))
            continue
        key = (tool, args)
        if key == run_key:
            run_len += 1
        else:
            run_key, run_len, run_start = key, 1, i
        if run_len == LOOP_RUN:
            issues.append(f"死循环：第 {run_start}~{i} 步连续 {run_len} 次重复 {tool}({args})")
        if key in seen:
            tag = "redundant_repeat"
        elif pending:
            exp_tool, _, exp_kw = pending[0].partition("|")
            if tool == exp_tool.strip():
                if args_match(args, exp_kw.strip()):
                    tag, pending = "correct", pending[1:]
                else:
                    tag = "bad_args"
            else:
                tag = "wrong_tool"
        else:
            tag = "wrong_tool"
        seen.add(key)
        labels.append((i, kind, f"{tool}({args})", tag))
    return labels, issues


def main():
    agg = {"correct": 0, "bad_args": 0, "wrong_tool": 0, "redundant_repeat": 0}
    looped = 0
    print("== 逐条标注 ==")
    for traj_id, task, expect, steps in TRAJ:
        labels, issues = annotate(steps, expect)
        stats = {"correct": 0, "bad_args": 0, "wrong_tool": 0, "redundant_repeat": 0}
        for _, kind, _, tag in labels:
            if kind == "C":
                stats[tag] += 1
        for tag in agg:
            agg[tag] += stats[tag]
        n = sum(stats.values())
        invalid = stats["wrong_tool"] + stats["bad_args"] + stats["redundant_repeat"]
        print(f"{traj_id} [{task}] 工具步 {n}:正确 {stats['correct']} / 错工具 "
              f"{stats['wrong_tool']} / 参数错 {stats['bad_args']} / 冗余 {stats['redundant_repeat']}")
        if n:
            print(f"  无效步占比 = {invalid / n:.1%}")
        for issue in issues:
            print(f"  !! {issue}")
        if issues:
            looped += 1
    total = sum(agg.values())
    tool_acc = (agg["correct"] + agg["bad_args"]) / total
    invalid_ratio = (agg["wrong_tool"] + agg["bad_args"] + agg["redundant_repeat"]) / total
    print("== 汇总 ==")
    print(f"轨迹数 {len(TRAJ)}；工具步总数 {total}；死循环率 = {looped / len(TRAJ):.1%} ({looped}/{len(TRAJ)})")
    print(f"工具选择正确率 = {tool_acc:.1%} ({agg['correct'] + agg['bad_args']}/{total})；"
          f"参数正确率 = {agg['correct'] / total:.1%} ({agg['correct']}/{total})")
    print(f"无效步占比 = {invalid_ratio:.1%} ({total - agg['correct']}/{total})")


if __name__ == "__main__":
    main()
\`\`\`

示例中的十条轨迹共包含 21 个工具调用步。t01 过程干净；t03 与 t07 选错工具；t09 首步工具名拼错，随后重试；t04 的参数未覆盖期望关键词，记为 \`bad_args\`；t05 与 t08 各出现一次同参数重复；t06 的第 2 至 4 步连续三次相同，触发死循环判定，第 5 步仍记为冗余重复。十条轨迹中只有 t06 触发死循环统计，死循环率为 10%。全部工具步中，正确 12 步、错工具 3 步、参数错 1 步、冗余 5 步，工具选择正确率为 61.9%，参数正确率为 57.1%，无效步占比为 42.9%。

轨迹级指标能够说明怎么走，不能说明走到了哪里。四个指标全绿而答案系编造的情况仍会出现；这属于层级之间的分工，不能归咎于指标失效。指标还有一个更隐蔽的盲区：期望序列本身可能过严。它只列出必须完成的调用，模型若走了另一条合法路径，死规则会误判。可行做法是把期望写成宽松关键词，把路径等价性交给裁判。

标注成本同样限制规模：十条轨迹可以人工标注，一千条则不可行；由模型为自己的步打标签又形成自评循环。规模化依赖抽样人工与自动 trace 的结合。指标之间还会相互冲突：步数最少未必最优，少而错更糟；无效步占比下降可能是模型停止调用工具并开始编造。轨迹级必须与任务级共同解释，才能避免把局部指标的改善误判为整体质量提升。

## 要点

- 轨迹由思考、工具调用、观察与回答四类步组成，四项指标统一以工具调用步为分母。
- 工具选择、参数、无效步与死循环分别刻画路径选择、执行精度、浪费程度与失控风险。
- 工具步按固定顺序标注为 correct、bad_args、wrong_tool 或 redundant_repeat，死循环需单独判定。
- 任务成功可能掩盖绕路、盲目尝试与越权写入，轨迹指标在错误级联前提供预警。
- 轨迹指标无法判断结果真伪，期望序列、标注成本与指标冲突都要求与任务级联合解释。
`;export{e as default};