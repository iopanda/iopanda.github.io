var e=`---
title: AI Agent 长时程可靠性：harness、上下文与误差复合的论文清单
date: 2026-12-09
category: ai-basics
summary: 梳理 2026 年下半年 Agent 论文的检索口径与代表工作，围绕 harness 变量、上下文治理与长任务误差复合给出工程检查清单。
tags: [ai, agent, long-horizon, harness]
keywords: [Agent Harness, 上下文工程, 长时程任务, 误差复合, 验证门, Agentic RL]
draft: false
---

固定模型权重、只替换编码 agent 的脚手架，在 50 个 SWE-bench Verified 任务上连续测量 35 个 harness 发布版本，得分并不保持平坦，而随版本持续漂移。相同权重在不同 harness 下表现出不同的 agent 能力。2026 年下半年，这一现象从工程细节上升为一等变量。本节围绕 Agent 层面的四个问题整理相关 arXiv 工作：Agent 研究正在解决什么，哪些论文具有复用价值，Meta Muse 的设计对应哪些研究，以及长时程复杂任务是否具备理论依据。

## 检索口径与筛选判据

清单的数据源为 arXiv API，按摘要全文匹配并按提交日期过滤，区间为 2026 年 7 月 1 日至 12 月 9 日。Semantic Scholar 在无密钥时返回 429，因此未采集引用数；「最有价值」改用四条判据：是否给出可复用的分析框架、实验是否控制变量、是否被后续工作作为基线引用、是否改变工程做法。所有条目均为预印本，除标注会议外未经同行评审。

规模信号支持上述问题设定：2026 年下半年，\`abs:"agent" AND abs:"long-horizon"\` 命中 2439 篇，\`abs:"agent harness" OR "agent engineering" OR "context engineering"\` 命中 781 篇，仅 11 月 1 日至 12 月 9 日的 \`abs:"agent"\` 就有 4971 篇。研究重心从「模型能否完成」转向「系统如何组织模型」。

## Harness 作为独立变量

harness 原指工程脚手架，当前被作为独立研究对象来测量。综述 2606.20683 将 agent 定义为「基础模型 + 执行 harness」，把 harness 拆成 observation、context、control、action、state、verification 六项运行时职责，并划出四代范式：prompt engineering、workflow、context engineering、harness engineering 与 agent-native training。2606.10106 进一步讨论 harness 的判定条件，给出纳入与排除测试，并以 Claude Code、Codex CLI、Aider、Cline、OpenHands、SWE-agent 逐一验证。

| 论文 | 工作内容 | 关键结论 |
|---|---|---|
| 2607.03691 | 固定模型，仅替换 harness，35 个 release × 50 个任务 | 性能随 harness 版本显著漂移；开源 harness 发布速度已超每天 2 次 |
| 2606.13643 RAH | 父 agent 生成脚本，并行启动子 harness | GPT-5 固定下 Codex 从 71.75% 升至 81.36% |
| 2608.25593 JIT-Agent | 将 harness 视为可机器生成的四模块产物 | DeepSeek-V4-Flash 在 DeepSearchQA 上提升 9.1，反超 GPT-5.6 |
| 2607.13683 HarnessBank | 对自动生成的 harness 做门控筛选 | 7 个基准提升 5.1% 至 15.4%；不存在通用最优 harness |

这组工作处理的是不可复现、不可比较、不可迁移三个问题，它们直接影响 agent 论文的实验有效性：测量到的性能差异可能来自脚手架而非模型。评测口径随之变化：CamAct 构建个人相册 agent 基准，TradeCraft 用 CREDO 过程评分替代黑箱收益，Web agent 安全研究主张安全由 harness 与模型共同决定，2610.32045 则发现加入 harness 后自适应攻击成功率显著上升，基座模型的安全能力不会自动迁移。

## 上下文与记忆的带宽约束

上下文工程由五条准则界定：相关性、充分性、隔离、经济性、来源可信（2603.09619），并配有从 prompt engineering 到 context engineering、再到 intent 与 specification engineering 的分层框架，其核心论断是控制上下文的一方控制行为。

记忆方向，2610.35089 将生命周期拆分为构造、维护、检索、整合、遗忘、治理与评测，并明确遗忘属于功能而非缺陷。2609.34649 将瓶颈定位在上下文管理策略本身，而非技能库规模，主张策略应被学习和演化。压缩方面，2610.41291 的 ASTC 在模型原生的 soft token 层执行压缩，端到端最多降低 59.84% 的 attention pairs；外挂训练式压缩器则需付出 12.3 至 194.9 倍算力。长轨迹中的历史既是资产也是噪声，HIPIF（2606.10507）采用子目标分解与已完成历史的折叠，StackPlanner（2601.05890）采用中心化分层与任务经验记忆，二者都针对上下文膨胀与误差堆积。

## 长时程任务的误差复合

设单步正确率为 $p$，在无外部纠偏条件下，$n$ 步全部正确的概率为：

$$
P_{\\text{all correct}} = p^{n}
$$

$p=0.95$、$n=50$ 时为 7.7%。多数长时程现象可从该式读出：错误会级联，会伪装成流畅输出，也会被攻击者利用。SWE-Milestone（2603.13428，ICML 2026）用 DeepCommit 从 commit 日志重建 Milestone DAG，在 12 个前沿模型、4 个框架上测得孤立任务超过 80%，连续演化场景降至 38.03%。AgentLAB（2602.16901）在 28 个环境、644 个用例中设置意图劫持、工具链、任务注入、目标漂移、记忆投毒五类攻击，单轮防御全面失效。

误差并不独立。TCOD（2604.24005）将其命名为 trajectory-level KL instability，根源在轮次之间的误差复合；World Model Science（2609.17419）观察到自组织临界、弱混沌与亚稳信念：任务压力跨越阈值后崩溃概率陡升，系统会在错误状态上停留较长时间，而局部正确的动作仍可继续执行。因此 $p^n$ 只是下界，实际表现更差。

理论依据由四块拼接而成，尚无统一版本：分层强化学习提供时间抽象，options 框架让一次决策跨过多个原子动作，工程对应物是 Matryoshka（2607.25090）由 orchestrator 持有紧凑状态、RAH（2606.13643）将「写脚本并行运行子任务」视为一个动作；有限工作记忆解释上下文为何是带宽而非仓库；闭环控制解释验证为何比生成便宜；测试时计算则以采样换取可靠性，其难点在于验证器比生成器更难编写。由此得到一条推论：长任务的上限取决于任务能否切分为每段可独立验收的单元。

## 训练信号、评测与设计映射

训练侧，BEACON（2605.06078）按里程碑切分轨迹，采用段内 reward shaping 与双尺度优势，ALFWorld 上达到 92.9%，GRPO 为 53.5%；ToolVerse（2607.15660）以约 400 个真实 MCP、约 4500 个工具构造环境，借助工具依赖图生成长程任务；OSCP（2612.13675）将有序状态变化预测作为辅助任务，在 ALFWorld 取得 84.6%、WebShop 取得 73.9%，且不增加推理开销。

截至 2026-12-09，Meta 未为 Muse 发布 arXiv 论文，公开材料为产品与技术博客以及 Muse Spark 1.2 的方法论页，因此以下为设计点到论文的映射。Muse 的产品形态是个人 AI agent，2026 年 12 月进入西班牙；Muse Code 是终端编码 agent 的 beta，由 Muse Spark 1.2 驱动。

| Muse 设计 | 解决的问题 | 对应论文 |
|---|---|---|
| 简单主循环 + 常驻异步后台 agent | 反复收集上下文成本高；长任务需要记忆连续性 | RAH 递归启动子 harness；Matryoshka 由 orchestrator 持有长程状态 |
| 本地 append-only 事件日志，单一事实源 | 崩溃恢复、审计与重放 | event sourcing；2609.34649 的显式状态管理；ShadowMem 纳入执行前风险评估 |
| 内置 /plan、/grill、/goal，计划需审批 | 方向漂移与计划不可执行 | AgentLAB 将 objective drifting 列为攻击类型；HORIZON 显示规划阶段失败占比最高 |
| fanout：每项任务一个子 agent，独占 git worktree | 并行写冲突与上下文隔离 | ToolVerse 的工具与环境隔离；多智能体路线图；收益取决于拆分是否真正隔离 |
| 模型与 harness 协同训练 | 两侧相互适配才能提升上限 | 2607.03691 证明 harness 是一等变量；JIT-Agent 将 harness 生成也纳入学习对象 |

官方示例为 GPU kernel 优化达到 1000 次以上工具调用、最长 24 小时，说明目标不是单次对话，而是可托管的工作进程，这也解释了事件日志与后台 agent 为何属于架构核心。

## 工程检查清单

- 排除 harness 混淆：报告性能前固定模型与任务集，否则数值缺乏可比性。
- 将任务切分到可独立验收：每段给出明确的完成标准。
- 状态外置：事件日志、文件、数据库作为唯一事实源，上下文只是其视图。
- 每 $k$ 步设置验证门：测试、类型检查、检索核对或二次评审任选其一。
- 允许弃权：校准不确定度，低于阈值时停止，优于编造完成结果。
- 不默认多智能体：2607.26922 中五个 agent 在本地 7B 模型上因误差累积将 GSM8K 从 75% 降至 45%，两次自纠达到 86.2%，token 还减少 7.4 倍。
- 评测使用连续任务：孤立任务分数会系统性高估能力，真实分布是持续演化的仓库。

清单中没有一项属于模型能力问题，全部指向系统如何组织模型。
`;export{e as default};