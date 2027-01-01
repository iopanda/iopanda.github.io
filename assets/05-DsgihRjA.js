var e=`---
title: 失败处理与自我修正：Agent 循环的分诊与护栏
date: 2026-09-03
category: ai-basics
summary: 将执行失败分为可重试、需换法与应放弃三类，讨论 Reflexion 的反思缓冲、三道防死循环护栏及其适用边界。
tags: [ai-agent, planning-reasoning, self-correction]
keywords: [失败分类, 指数退避, Reflexion, 自我修正, 防死循环]
draft: false
---

多步 Agent 的失败通常不表现为进程崩溃。工具返回错误、检索结果为空、计划过时或参数不合法时，循环仍可能继续运行，把错误结果带入后续步骤，最终生成措辞完整但结论不可靠的回答。由于输出表面连贯，这类失败比显式报错更难识别，用户也缺少判断结果可信度的依据。

失败处理需要为每次失败指定类别、处置路径和停止条件，使失败在控制流中留下明确痕迹。以下内容讨论失败分类、重试策略、Reflexion 的反思机制和防死循环护栏，并给出一个可运行的参考实现。

## 失败的分类与分诊位置

自我修正（self-correction）是 Agent 利用执行反馈调整后续行为的能力。它与重试的区别在于动作是否改变：重试对同一动作再次执行，自我修正则更换动作，或决定停止。执行中的失败通常首先表现为 Observation 中的错误，例如 \`Action: read_scores['data/scores.jso']\` 得到 \`Observation: 失败：文件不存在\`。失败处理是在该观察与下一次决策之间插入的分诊逻辑。

分诊围绕三个问题展开：换个时间执行是否会成功，动作本身是否正确，目标当前是否可达。由此得到三类处置：

| 类别 | 判定问题 | 课程助教实例 | 处置 |
|---|---|---|---|
| 可重试 | 换时间做会成功吗（瞬时） | 429 限流、读取超时、网络抖动、5xx | 指数退避重试，设上限 |
| 需换法 | 动作本身错了吗（方法或参数） | 选错工具、中文参数、路径拼错、计划过期 | 换工具、改参数、修订计划，不重试原动作 |
| 应放弃 | 目标现在可达吗 | 资料不存在、权限不足、需求自相矛盾、成本已超 | 停止并上报：中间成果、原因、替代建议 |

处置顺序呈瀑布结构：先判断是否可重试，成本最低；再判断是否需要更换方法；最后才考虑放弃。三类处置在参考实现中各有对应分支。

多步 Agent 的整体成功率是各步成功率的乘积。五步任务在每步成功率 90% 时，整体成功率约为 59%（0.9⁵）；十步任务降至约 35%。步骤越多，至少失败一次的概率越接近 1。规划本身会延长任务链，因此失败处理是规划能力的配套基础设施。

缺少失败处理的循环会出现三类问题：同一请求被无限重发，持续消耗预算并加重限流；失败的动作被忽略，错误结果进入后续步骤；进程直接退出，只向用户交付半成品。课程助教场景中，学员询问导出成绩表为何少了两行，Agent 读取错误文件、使用错误公式，随后给出流畅结论。该结果比拒绝回答更危险，因为用户没有理由怀疑它。

失败分诊是横切层，不改变 Thought 的生成方式，只接管 Observation 的失败分支。内层无法处理资源缺失等问题时，失败逐级上报，由外层计划循环决定更换方法或放弃。这与第 04 章「任一步失败后回传规划器、修订计划重跑」的机制衔接。工具返回与失败信息都来自外部，分诊时应将失败 Observation 作为数据处理，避免将其当作指令执行。

\`\`\`
外层：计划循环（P&E）
  任一步失败 → 失败原因回传规划器 → 修订计划 / 放弃
内层：动作循环（ReAct）
  Thought → Action → Observation
         └─ 失败分诊（横切层）
              可重试 → 退避后重试同一动作
              需换法 → 生成新 Thought / 上报外层修订计划
              应放弃 → 熔断，停止循环并上报中间结果
\`\`\`

## 重试策略

重试的前提是错误具有暂时性。429 表示限流窗口，等待后请求可能成功；400 表示请求本身不合法，重复提交不会改变结果，只会放大成本。两者的处置路径不同：

| 错误特征 | 例子 | 是否重试 | 策略 |
|---|---|---|---|
| 瞬时：换时间会成功 | 429 限流、5xx、连接超时 | 是 | 指数退避加抖动，2~5 次封顶，读取 Retry-After |
| 永久：换时间一样失败 | 400 参数错误、401 鉴权失败、文件不存在 | 否 | 走「换法 / 放弃」分支 |

退避使重试间隔按指数增长，例如 0.2 秒、0.4 秒、0.8 秒；抖动加入随机量，避免多个请求同时重试。重试次数与总耗时应设上限，无限重试会把瞬时错误转化为持续的负载。写操作重试前需要确认上一次是否已经成功，否则可能出现重复提交。课程助教中的重复提交批改单就是这一问题的具体表现。

## Reflexion 与反思缓冲

Reflexion（Shinn 等，NeurIPS 2023）不更新模型权重，而是让 Agent 把失败经历改写为语言反思，存入情景记忆缓冲（episodic memory buffer），在下一次尝试开始时注入上下文。论文将这种以语言作为强化信号的方式称为言语强化学习（verbal reinforcement learning）。

结构由三部分组成：actor 生成轨迹并执行动作，evaluator 对轨迹评分或判定成功，self-reflection 将失败转化为「下次如何做」的文本。失败信息经过加工后成为可复用的教训，不会在下一步被直接丢弃。

论文报告 HumanEval 编程任务的 pass@1 达到 91%，高于论文中 GPT-4 对照的 80%；ALFWorld 等序列决策任务也显著超过基线。落到工程中，一种做法是在第 04 章的失败回传中追加「第几步失败及原因」，触发规划器重排计划；更进一步是把教训写入反思缓冲，跨轮次复用。参考实现中的 memory 列表是该缓冲的最小形式，实际系统可将其拼入下一轮 system 消息。反思内容可能包含幻觉，注入前需要 evaluator 复核，并限制每个任务的反思轮数。

## 防死循环护栏与参考实现

即使分诊覆盖常见错误，循环仍可能因重复动作、计划僵化或预算失控而无法结束。循环顶部需要三类护栏：

| 护栏 | 防护对象 | 实现 | 代价 |
|---|---|---|---|
| 最大步数 | 无限绕圈 | 循环计数，超过即熔断 | 可能中断正常的长任务，上限按任务类型设定 |
| 重复动作检测 | 重复执行同一动作并反复失败 | 连续失败计数、动作哈希 | 可能误判相似动作，因此只统计连续失败，成功即清零 |
| 成本上限 | 预算失控 | 累计 token、金额、时长，超限熔断 | 需要先有成本基线 |

护栏触发后需要优雅放弃：输出已完成的中间结果、失败原因与替代建议，并写入日志。这些日志构成后续评测与可观测性的输入。

\`\`\`python
"""self_correct_demo.py —— 失败处理流程与防死循环护栏（纯 Python 3，无第三方依赖）。"""
import time

class ToolError(Exception):
    """带类别的工具失败：kind 取 transient（瞬时）/ invalid（参数错）/ missing（资源缺失）。"""
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind

env = {"flaky_left": 2}   # 前 2 次调用模拟瞬时错误（429 限流 / 网络抖动）

def read_scores(path):
    if path != "data/scores.json":
        raise ToolError("missing", "文件不存在：%s，请检查路径或换用 search_course" % path)
    if env["flaky_left"] > 0:
        env["flaky_left"] -= 1
        raise ToolError("transient", "429 限流：读取超时，请稍后重试")
    return "张伟:58,62;李娜:91,88"

def calc(expr):
    if not set(expr) <= set("0123456789.+-*/() "):   # 中文词 / 中文括号一律判为非法参数
        raise ToolError("invalid", "参数不合法：算式含中文或非法字符：%s" % expr)
    return str(eval(expr))   # 仅演示用；生产环境请换白名单解析器

TOOLS = {"read_scores": read_scores, "calc": calc}

def call_with_retry(action, max_retries=2):
    """处置① 可重试：只对瞬时错误做指数退避重试；其余错误直接抛给上层分类。"""
    name, arg = action.split("(", 1)
    arg = arg.rstrip(")").strip("'\\"")
    for attempt in range(max_retries + 1):
        try:
            return TOOLS[name](arg)
        except ToolError as err:
            if err.kind != "transient" or attempt == max_retries:
                raise
            delay = 0.2 * (2 ** attempt)   # 退避：0.2s → 0.4s → 0.8s
            print("    [重试] 瞬时错误，退避 %.1fs 后重试（%d/%d）……" % (delay, attempt + 1, max_retries))
            time.sleep(delay)

def run(trajectory, max_steps=8, max_calls=10, max_tokens=2000):
    """按序尝试动作；循环顶部的三个 if 即防死循环三件套。"""
    steps = calls = tokens = 0
    failed_streak = {}   # 重复动作检测：动作 → 连续失败次数
    memory = []          # 反思缓冲：失败教训写回，供下一轮参考
    print("== 任务：读取成绩并计算平均分 ==")
    for action in trajectory:
        steps += 1
        calls += 1
        tokens += 120    # 每次模型决策的 token 开销（模拟）
        if steps > max_steps:                        # 护栏①：最大步数
            print("[放弃] 超过最大步数 %d，停止并上报" % max_steps)
            return "give_up"
        if calls > max_calls or tokens > max_tokens: # 护栏③：成本上限
            print("[放弃] 超过调用次数 / token 预算上限，停止并上报")
            return "give_up"
        if failed_streak.get(action, 0) >= 2:        # 护栏②：同一动作将第 3 次连败 → 终止
            print("[放弃] 动作 %s 连续失败，判定方法无效，停止" % action)
            return "give_up"
        print("步骤 %d：%s" % (steps, action))
        try:
            obs = call_with_retry(action)
        except ToolError as err:
            failed_streak[action] = failed_streak.get(action, 0) + 1
            if err.kind == "invalid":   # 处置② 需换法：参数错不重试，记教训换写法
                note = "教训：calc 只接受 ASCII 算式，中文参数必败；下一步改写参数而非重试"
                memory.append(note)
                print("    [换法] %s" % note)
                continue
            print("    [放弃] %s" % err)  # 处置③ 应放弃：资源缺失，不重复执行
            return "give_up"
        failed_streak.clear()            # 成功后清零：重复检测只看「连续」失败
        tokens += len(obs)
        print("    Observation：%s" % obs)
    print("== 完成 == 反思缓冲：%s" % (memory or ["无"]))
    return "done"

if __name__ == "__main__":
    run(["read_scores('data/scores.json')", "calc('平均分')", "calc('(58+62)/2')"])  # 场景 1：重试 → 换法 → 成功
    print("\\n—— 场景 2：资源缺失 → 应放弃，不重复执行 ——")
    run(["read_scores('data/others.json')"])
    print("\\n—— 场景 3：同一无效动作连犯 → 重复护栏终止 ——")
    run(["calc('平均分')", "calc('平均分')", "calc('平均分')"])
\`\`\`

代码有三处入口。call_with_retry 只对 transient 错误执行指数退避重试，invalid 与 missing 直接上抛，对应重试策略一节的分类重试。run 的异常分支中，invalid 将教训写入反思缓冲并继续，missing 直接放弃。循环顶部的三个条件分别检查最大步数、调用与 token 预算以及同一动作的连续失败次数。场景 3 演示了同一无效动作如何被重复检测终止。

将 \`env["flaky_left"]\` 改为 5 后，重试次数耗尽，错误上抛。此时需要判断的已不再是重试策略，而是该层是否应当负责这类错误。

## 边界与排错

| 症状 | 原因 | 处理 |
|---|---|---|
| 重试将瞬时错误拖成长时间故障 | 无退避、无上限，重试加重限流 | 退避、抖动、限次限时，优先读取 Retry-After |
| 反思导致 Agent 反复修正错误 | 反思本身可能产生幻觉，将成功轨迹误判为失败 | 注入前由 evaluator 复核，限制每个任务的反思轮数 |
| 重复护栏误杀正常流程 | 将不同但相似的动作视为重复 | 只统计同一动作的连续失败，成功后清零 |
| 分诊层无法处理资源缺失 | 内层缺少跨步骤信息 | 失败上报外层计划循环，由其决定修订计划或放弃 |
| 成本上限缺少依据 | 没有成本基线 | 使用评测数据设定均值与系数 |

## 要点

- 失败处理按可重试、需换法、应放弃三类分诊，处置顺序从低成本到高成本。
- 多步任务的整体成功率随步骤数下降，失败处理是规划能力的必要组成。
- 重试只适用于瞬时错误，需要指数退避、抖动、次数与时长上限，并考虑写操作幂等性。
- Reflexion 将失败改写为语言反思并存入情景记忆缓冲，跨轮次注入上下文。
- 最大步数、重复动作检测与成本上限构成三类护栏，触发后应输出中间结果和原因。
`;export{e as default};