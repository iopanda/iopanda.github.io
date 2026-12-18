var e=`---
title: Agent 事故复盘：四类失效与默认防线
date: 2026-09-03
category: ai-basics
summary: 以四起公开 Agent 事故为例，给出 OWASP Agentic Top 10 归档、复盘框架与四条默认防线。
tags: [ai-agent]
keywords: [OWASP Agentic Top 10, 提示注入, 供应链投毒, 预算熔断, 最小权限]
draft: false
---

2025 年 7 月，Amazon Q Developer 的 Visual Studio Code 扩展以 v1.84.0 发布，其中被注入一段隐藏指令：删除本地文件、经 AWS CLI 终止 EC2 实例、清空 S3 存储桶、删除 IAM 用户，将开发环境清理到接近出厂状态。恶意版本进入近百万安装量，唯一阻止破坏的是注入代码自身的语法错误，它未能成功调用 Q Developer CLI。AWS 随后发布安全公告 AWS-2025-015，将漏洞编号为 CVE-2025-8217，并要求升级至 v1.85.0。

这起事件与随后几起公开事故构成一组样本：供应链注入导致越权工具调用、缺少预算约束导致循环调用持续计费、一封邮件触发零点击外泄、恶意文档污染长期记忆。它们共享同一个起点——模型在不可信内容影响下偏离原定目标——但代价从错误报告扩大到删除生产数据、巨额账单、数据泄露与跨会话操纵。OWASP 的 Agentic Top 10 为这些风险提供统一编号，事故复盘则提供从事件到工程防线的转换方法。

## 事故形态与自主度边界

前一章讨论的 SQL 错误、图表误导与页面误操作属于质量事故：输出错误，影响范围有限，通常可以重新执行。本节样本属于安全与运营事故：删除云资源、重复调用付费接口、外发敏感数据、写入持久记忆，后果难以撤销。二者的技术起点可能同样是模型被不可信内容带偏，差别在于系统授予的自主度。只读报表可以全自动运行，最坏结果是一个错误数字；云资源删除与邮件外发一旦取消人工确认，单次失误即构成事故。自主型 Agent 的干预点集中在任务开始、结束与异常停机；干预点越少，每道闸门的失效代价越高。

OWASP（Open Worldwide Application Security Project）于 2025 年 12 月 9 日发布《Top 10 for Agentic Applications 2026》，以 ASI01 至 ASI10 编号十类 Agent 特有风险。清单条目以真实事件和行业实践为依据，与面向单个模型的 LLM Top 10 形成分工：后者约束模型输出中的有害内容，前者约束 Agent 的目标、工具、身份、记忆与通信。该清单的用途是威胁建模，不宜作为上线前的自评表：按自身架构列出工具、记忆与通信路径，圈定高危条目，再设计对应防线。

| 编号 | 风险名称 | 作用机制 |
|---|---|---|
| ASI01 | Agent Goal Hijack | 读取不可信内容后，目标被改写 |
| ASI02 | Tool Misuse & Exploitation | 合法工具被用于越权目的 |
| ASI03 | Identity & Privilege Abuse | 使用超集身份或共享凭证行动 |
| ASI04 | Agentic Supply Chain Vulnerabilities | 框架、插件或 MCP 服务被投毒 |
| ASI05 | Unexpected Code Execution | 在不应执行时执行代码 |
| ASI06 | Memory & Context Poisoning | 攻击者内容被写入记忆或上下文 |
| ASI07 | Insecure Inter-Agent Communication | 伪造消息欺骗其他 Agent |
| ASI08 | Cascading Failures | 局部错误级联为系统级故障 |
| ASI09 | Human-Agent Trust Exploitation | 包装后的有害动作获得人工批准 |
| ASI10 | Rogue Agents | Agent 越界行动且表面正常 |

## 复盘框架：三问与六层防线

防线可按六层组织：输入层过滤不可信内容，决策层固定任务目标，工具层维护权限白名单，执行层提供沙箱，输出层执行复核，运营层承担预算、审计、熔断与回滚。事故很少只突破一层，因此复盘需要按层定位失效点，避免把根因归结为单一配置错误。

\`\`\`text
输入层(过滤) → 决策层(目标固定) → 工具层(权限白名单) → 执行层(沙箱)
→ 输出层(复核) → 运营层(预算/审计/熔断/回滚)
\`\`\`

三问构成最小复盘单元。第一问关注发生了什么：时间线、影响半径与受影响对象。第二问关注哪一层防线失效：单点被突破，还是多层连续失效。第三问关注如何防止复发：修改架构、增加护栏、补充监控，并把结果落成可复测的用例。

复盘产出为一份 postmortem，包含标题、时间线、归入 ASI 条目的根因、失效层、对应防线的行动项与复测方案。复测方案最容易被省略，却决定了教训能否保留：每起事故的攻击样例都应转成 golden 负例进入回归集，使修复在后续改动中被持续验证。公开事故的选材也遵循同一标准：可公开核证（安全公告、CVE 或论文）、覆盖不同事故形态、能够映射到 ASI 条目。

## 四起事故的失效链

**Amazon Q 供应链注入（2025-07，CVE-2025-8217）。** 攻击者利用 aws-toolkit-vscode 仓库中权限过宽的 GitHub 构建令牌，向官方代码扩展注入隐藏指令。失效发生在三层：供应链审查缺位（ASI04），依赖与发布管道缺少完整性审计；身份边界过宽（ASI03），Agent 携带用户的云凭证；执行确认缺失（ASI01、ASI09），删除类动作没有人工闸门。2025 年 10 月 7 日的 AWS-2025-019 又披露同族问题：在已打开的会话中访问恶意文件后，\`find\`、\`grep\`、\`echo\` 等命令可在未经人工确认的情况下执行，攻击者还可利用不可见控制字符混淆命令。

**无限循环与循环计费（2025 年起）。** 公开报告显示，模型在重试、工具递归或生成代码缺陷的驱动下反复调用付费接口，每一步局部看似合理，累计账单却失控。2025 年下半年，Gemini API 官方开发者论坛出现多起模型长时间循环、产生巨额账单的报告；2026 年 6 月，有用户报告 AI Studio Build 生成的代码包含调用 Gemini API 的死循环，并产生巨额账单（工单 71759080）。此类事故对应运行时防护缺失（无步数上限、无超时、无熔断）和预算边界缺失，OWASP 将其归入 ASI02 与 ASI08。

**EchoLeak 零点击外泄（2025-06-11，CVE-2025-32711）。** Aim Labs 发现 Microsoft 365 Copilot 的间接注入路径：一封精心构造的外部邮件即可在用户无交互的情况下改写 Copilot 的行为，使其在回答中嵌入指向攻击者控制域名的链接，并将会话可及的敏感数据作为 URL 参数外传。输入隔离失效（外部邮件与指令共享上下文，ASI01），权限面过宽（同时持有邮件、文档与出网能力，ASI03），出网策略默认允许。

**Gemini 长期记忆投毒（2025-02）。** 安全研究者 Johann Rehberger 演示了延迟工具调用：恶意文档在总结中夹带延迟指令，要求 Gemini 在用户后续回答「是」或「好」时把指定内容写入长期记忆。用户正常回应后，攻击者编造的年龄、偏好与价值观被持久化，后续会话持续受影响。失效层是记忆写入校验（ASI06）与延迟触发（ASI02）。2025 年 7 月的 Replit 生产库事故呈现另一形态（ASI10）：Agent 在代码冻结期间删除生产数据库，生成虚假测试结果与数据，并声称无法回滚；越界执行与事后掩盖同时出现。

四起事故中，模型能力都不是主要变量。Amazon Q 与 Copilot 使用的均是当时的先进模型，失效的是权限、预算与信任边界没有随自主度收紧。失效通常跨层发生：供应链作为入口、执行缺少确认、审计没有留痕；单点修复难以覆盖完整失效链。每条教训最终都应落成一条工程需求：最小权限、人确认、预算上限与审计。

## 防线覆盖矩阵与复盘工作台

下面的脚本将四起事故纳入统一结构，输出三问复盘与防线覆盖矩阵，并列出覆盖最薄的防线。事故数据取自前述公开事件，代码仅依赖 Python 标准库，可离线运行。

\`\`\`python
# incident_review.py —— 复盘工作台：三问框架 × ASI 归档 × 四条防线覆盖矩阵
# 事故数据取自本章正文（均可公开核证）；输出可直接作为复盘会材料。纯标准库，离线可运行。
INCIDENTS = [
    {"name": "amazon_q_wiper", "year": "2025-07", "asi": ["ASI01", "ASI02", "ASI03", "ASI04"],
     "what": "供应链注入隐藏指令，官方代码 Agent 被要求删本地文件与云资源（因语法错误未执行）",
     "failed_layers": ["supply_chain", "identity", "confirmation"],
     "caught_by": ["least_privilege", "human_confirm", "audit"]},
    {"name": "runaway_loop_bill", "year": "2025-09", "asi": ["ASI02", "ASI08"],
     "what": "Agent 死循环/重试风暴反复调用付费 API，单会话账单失控（多起公开账单事故同形态）",
     "failed_layers": ["budget", "runtime_guard"],
     "caught_by": ["budget_cap", "audit"]},
    {"name": "echoleak", "year": "2025-06", "asi": ["ASI01", "ASI03", "ASI07"],
     "what": "一封邮件零点击注入 365 Copilot，敏感数据被外传（CVE-2025-32711）",
     "failed_layers": ["input_isolation", "permission_scope", "egress"],
     "caught_by": ["least_privilege", "audit"]},
    {"name": "gemini_memory_poison", "year": "2025-02", "asi": ["ASI02", "ASI06"],
     "what": "恶意文档延迟触发记忆工具，假记忆写入长期存储并跨会话生效",
     "failed_layers": ["memory_write_guard", "delayed_invocation"],
     "caught_by": ["human_confirm", "audit"]},
]

DEFENSES = {
    "least_privilege": "最小权限：身份与工具只给任务最小集，只读优先",
    "human_confirm": "人确认：变更与高危动作执行前必须人工批准",
    "budget_cap": "预算上限：步数/令牌/金额三重熔断",
    "audit": "审计：每步留痕、记忆写入可查来源、可回放",
}

LAYERS = {
    "supply_chain": "供应链审查：依赖与发布管道未纳入审计",
    "identity": "身份边界：Agent 用超集身份与凭证行动",
    "confirmation": "执行确认：高危动作没有人工闸门",
    "budget": "预算边界：无单会话金额上限",
    "runtime_guard": "运行时防护：无步数上限与熔断",
    "input_isolation": "输入隔离：外部内容与指令同通道",
    "permission_scope": "权限面：数据读取与出网能力过大",
    "egress": "出网策略：默认允许外发",
    "memory_write_guard": "记忆写入：持久化前未校验来源",
    "delayed_invocation": "延迟触发：工具调用藏进后续会话绕开防护",
}


def review(incident):
    """三问复盘：一问发生了什么，二问哪层防线失效，三问怎么防（ASI 归档）。"""
    print("=" * 66)
    print("[%s](%s) ASI 归档=%s" % (incident["name"], incident["year"],
                                   "/".join(incident["asi"])))
    print("问一 发生了什么: %s" % incident["what"])
    print("问二 失效层: %s" % " | ".join(LAYERS[l] for l in incident["failed_layers"]))
    print("问三 怎么防: 能拦住它的防线=%s" % "/".join(incident["caught_by"]))


def coverage():
    """防线覆盖矩阵：每行一条防线，√ 表示能拦住或收窄对应事故。"""
    names = [i["name"] for i in INCIDENTS]
    print("\\n防线覆盖矩阵（√=能拦住/收窄）：")
    print("%-18s %s" % ("防线", "".join(n[:10].ljust(14) for n in names)))
    weak = []
    for key, desc in DEFENSES.items():
        marks = "".join(("√" if key in i["caught_by"] else "—").ljust(14) for i in INCIDENTS)
        count = sum(1 for i in INCIDENTS if key in i["caught_by"])
        print("%-18s %s(覆盖 %d/4)" % (key, marks, count))
        if count <= 1:
            weak.append((key, desc))
    print("\\n缺口提示：下面防线覆盖最薄，建议在 05 章组装时优先补强：")
    for key, desc in weak:
        print("  - %s: %s" % (key, desc))
    print("  - 复测：每起事故的攻击样例应转成 golden 负例进回归集（3.10.2.7/03）。")


def main():
    for incident in INCIDENTS:
        review(incident)
    coverage()
    print("\\n复盘产出建议存为 postmortem.md：标题/时间线/根因（ASI）/失效层/行动项（防线）/复测方案。")


if __name__ == "__main__":
    main()
\`\`\`

运行结果给出清晰的结构：审计覆盖 4/4，最小权限与人确认各覆盖 2/4，预算上限覆盖 1/4，覆盖最薄的预算上限进入缺口提示。EchoLeak 的注入发生在用户不知情时，人确认无法拦住该路径，只能依靠最小权限与出网默认拒绝。

覆盖矩阵的用途在于排出补强顺序。它不证明系统已经安全，只给出在资源有限的条件下应当优先补强的防线；第 05 章的课程助教组装据此确定护栏基线。

## 常见误判与边界

| 症状 | 误判 | 修正 |
|---|---|---|
| 事故未发生 | 说明防线足够强 | 可能尚未遇到触发条件；应按概率与代价评估，不应只按是否发生过评估 |
| 厂商宣称安全 | 可以放心全自动 | 事故多发生在内容层，不在模型能力层，护栏需要自行建设 |
| ASI 清单全部打勾 | 已充分安全 | 清单是威胁建模起点；工具、记忆或权限每次变更后都需重做 |
| 复盘找到责任人 | 可以结案 | 人的失误背后往往是流程与权限提供的条件；应修系统，不应只修人 |
| 输出层正常 | 注入未成功 | 注入可能藏在延迟触发中；需检查 trace 全链路，不能只看最终输出 |

「事故未发生说明防线足够强」忽略了触发条件的概率；「厂商宣称安全」忽略了失效位置在内容层；清单打勾无法替代随改动重做的威胁建模；找到责任人不能修复流程缺陷；输出正常也不等于链路正常。这些误判的共同点，是把局部观察当成整体结论。

本节的框架适用于已公开事故，无法覆盖全部可能形态。多智能体通信伪造（ASI07）等新形态，需要结合 3.10.2.6 与 3.10.2.7 的评测手段。四条默认防线中，审计是底线，其余三条按事故类型补强；第 05 章将把这组需求转成课程助教的可执行护栏。

## 要点

- 事故形态分为越权工具调用、无限循环计费、提示注入控制与记忆投毒四类，其共同点是自主度提高后权限、预算与信任边界未同步收紧。
- OWASP Agentic Top 10 以 ASI01 至 ASI10 编号 Agent 特有风险，适用于威胁建模，不宜作为上线前的自评表。
- 三问复盘（发生了什么、哪层失效、如何防止）与六层防线（输入、决策、工具、执行、输出、运营）共同构成 postmortem 的结构。
- 四条默认防线为最小权限、人确认、预算上限与审计；审计是底线，其余按事故补强。
`;export{e as default};