var e=`---
title: Codex 的跨实现对比与设计取舍
date: 2026-09-03
category: ai-basics
summary: 以八维框架比较 Codex 与五种编码代理实现，提炼六项可复用设计、四项需规避的问题，并说明每项结论的源码或 issue 依据。
tags: [ai-agent, codex-source]
keywords: [八维框架, 设计签名, 沙箱策略, 策略-平台分离, 拒绝检测]
draft: false
---

对 Codex 的源码分析如果只覆盖仓库结构、主循环、沙箱与配置，容易把每一项实现都视为彼此独立的工程选择。只有把同一组问题放到其他编码代理实现上比较，才能判断哪些方案具有普遍性、哪些做法源于 Codex 自身的约束，以及哪些问题在其他项目中同样可能复现。以下分析沿用 3.10.2.9 的八维框架，将 Codex 与 Claude Code、Hermes Agent、OpenCode、Pi Coding Agent 和 GitHub Copilot 并置，给出可复用的设计条目与需要规避的问题，并为每项结论标注源码位置或 issue 编号。

比较的前提是证据粒度一致。Codex 一侧的论断均落到具体文件与行号；其余实现只引用各自 README 中已经核证的内容。因此，跨实现差异只用于说明设计落点，不构成源码层面的优劣判断。

## 八维框架与设计签名

3.10.2.9 为六个分析对象设定了同一组问题：源码结构与入口、主循环、上下文、工具、记忆、协议与扩展、评测与质量、安全。八个维度并非理论分类，而是每个实现都必须回答的八个工程问题。所谓设计签名，是一个实现在这些问题上反复表现出的偏好。Codex 在源码结构、工具、协议和安全四个维度投入最多，在记忆维度则明显克制：它没有独立的长期记忆子系统，而是用分层 AGENTS.md 与会话历史承担项目记忆。

源码分析回答某件事如何实现，横向对比回答为什么选择这一实现。把 Codex 的答案与其他五种答案并置，才能同时看到每种选择的长处与代价。

表 1 汇总 Codex 的主要设计签名与源码证据。

| 设计签名 | 关键做法 | 源码证据 |
| --- | --- | --- |
| Rust 核心与单二进制入口 | 一个主二进制承载 CLI、TUI 与 exec 入口 | \`cli/src/main.rs:1043\`、\`exec/src/lib.rs:246\` |
| Responses API 深度绑定 | wire_api 仅保留 responses，凭据按 ChatGPT 登录与 API key 分流 | \`model-provider-info/src/lib.rs:57/87\`、\`:292-310\` |
| 策略与平台分离的沙箱 | 意图层枚举，平台层分别翻译为 Seatbelt、bwrap+seccomp 或受限令牌 | \`protocol.rs:1066-1118\`、\`seatbelt.rs:844\` |
| AGENTS.md 分层拼接 | 从根目录到当前工作目录逐层收集，以 \`--- project-doc ---\` 分隔 | \`agents_md.rs:39-46\`、\`:352-378\` |
| 审批模型演进 | approval_policy 迁移至 AskForApproval，废弃值直接报错 | \`protocol.rs:966-1024\`、\`core/src/config/mod.rs:3635-3640\` |

## 五种实现的定位差异

下表列出其余五个实现相对 Codex 的定位与差异，信息均来自各自的 README，核证粒度止于 README。

| 实现 | 定位 | 与 Codex 的关键差异 |
| --- | --- | --- |
| Claude Code | 闭源 CLI 核心与 MIT SDK 外壳，SDK 以消息帧暴露循环 | 核心不可读，开放面为 permissionMode、四级 settings（user、project、local、managed）、hooks 事件闸与 SKILL.md 标准；发行策略与 Codex 的全开源相反 |
| Hermes Agent | MIT 许可的 Python 全栈实现，以自我进化为核心主张，技能、记忆与用户画像均为运行时可变资产 | 记忆与技能是头等公民，包括 FTS5 会话检索、Honcho 用户建模与 cron；与 Codex 依托 AGENTS.md 的克制路线形成两极 |
| OpenCode | MIT 许可的 TypeScript monorepo，客户端与服务端解耦，内置 LSP，并通过 AGENTS.md 完成引导 | 单一 TypeScript 栈；以 LSP 提供符号与诊断，替代 Codex 的 grep 式理解；build 与 plan 两种模式复用同一循环并切换权限上下文 |
| Pi Coding Agent | 极简 TypeScript 实现，默认四个工具，功能有意外置为扩展 | 不内置 MCP、子代理、plan mode 与权限弹窗；Codex 把安全放在核心，Pi 将其交给容器与供应链硬化 |
| GitHub Copilot | 平台化 Agent 家族，服务端 harness 闭源，以 Issue 到 draft PR 的异步工作流为核心 | 循环运行在云平台，PR 同时承担检查点与人工闸门；Codex 是本地单进程代理，护栏位于操作系统沙箱与审批流程 |

表内差异描述的是分层与落点的不同，并非优劣排序。以审批为例，Claude Code 使用 permissionMode 与 hooks 事件闸，Codex 把审批插入工具分发链，GitHub Copilot 则把 PR 与 CI 作为平台闸门；三者目标相近，工程位置不同。

## 可复用的六项设计

以下六项设计在 Codex 源码中有明确定位，且不依赖其具体业务逻辑，可作为其他编码代理的结构参考。

**策略与平台分离的沙箱架构。** 意图层只声明沙箱语义，平台后端负责翻译。策略枚举定义在 \`protocol/src/protocol.rs:1066-1118\`：

\`\`\`rust
// protocol/src/protocol.rs:1066-1118（节选）
pub enum SandboxPolicy {
    #[serde(rename = "danger-full-access")]
    DangerFullAccess,
    #[serde(rename = "read-only")]
    ReadOnly { network_access: bool },
    #[serde(rename = "workspace-write")]
    WorkspaceWrite { writable_roots: Vec<AbsolutePathBuf>, network_access: bool },
}
\`\`\`

平台侧由 \`seatbelt.rs:844\` 的 \`create_seatbelt_command_args\` 与 \`linux_run_main.rs:159\` 完成翻译。新增平台时只需补充一个翻译器，策略语义不会随平台变化。

**AGENTS.md 分层拼接。** 文件名与分隔符集中为常量，从根目录到当前工作目录逐层收集，每层只取第一个命中文件，并对总量设置预算（\`agents_md.rs:66-90\`）。常量定义如下：

\`\`\`rust
// core/src/agents_md.rs:40-46
pub const DEFAULT_AGENTS_MD_FILENAME: &str = "AGENTS.md";
pub const LOCAL_AGENTS_MD_FILENAME: &str = "AGENTS.override.md";
const AGENTS_MD_SEPARATOR: &str = "\\n\\n--- project-doc ---\\n\\n";
\`\`\`

拼接规则收敛到一处，可以避免目录层级增加后上下文失控。

**审批插入点位于工具分发链。** PreToolUse 钩子在分发途中拦截，Blocked 以 \`RespondToModel\` 回传模型（\`registry.rs:567-591\`）；PostToolUse 在结果返回前复查（\`registry.rs:684-731\`）。把审批实现为分发链上的可插拔闸门，新增工具会自动纳入检查，不依赖各个 handler 自行补上校验。

**deny-read 构成无沙箱执行的硬边界。** 当策略包含拒读路径时，禁止以无沙箱方式升级执行；确需放宽时也回退到默认沙箱重试（\`sandboxing.rs:275-295\`）。拒绝集是硬边界，任何升级路径都不得绕过。

**受保护目录的 carveout 与防逃逸。** \`.git\`、\`.codex\` 等受保护元数据（\`permissions.rs:27-29\`）以 \`(require-not (literal/subpath ...))\` 排除，连首次创建 \`.codex\` 目录也会被阻止（\`seatbelt.rs:555-563\`）；对保护目录祖先的 rename 与 unlink 单独 deny（\`seatbelt.rs:871-889\`、\`:1008-1017\`）。保护一个路径时，需要同时保护其祖先不被重命名或移除。

**废弃值直接报错。** 审批配置从 \`approval_policy\` 演进到 \`AskForApproval\`（\`protocol.rs:966-1024\`，默认 OnRequest）。旧值 \`untrusted\` 一旦显式配置即报错（\`core/src/config/mod.rs:3635-3640\`），yolo 与其他参数的冲突交由 clap 拒绝（\`tui/src/cli.rs:139-144\`）。迁移期保留静默兼容，会让旧配置获得新语义；直接报错更利于暴露配置问题。

## 需规避的四类问题

以下四项问题在 Codex 的源码或 issue 中有对应记录，移植其结构时应先检查自身实现是否存在相同条件。

**macOS 网络放行。** [issue #10390](https://github.com/openai/codex/issues/10390) 记录的问题是：macOS 的 Seatbelt 沙箱在 workspace-write 模式下无条件设置 \`CODEX_SANDBOX_NETWORK_DISABLED\`，导致即使配置 \`network_access = true\`，沙箱内所有外连仍然失败；当时确认的规避方式是绕过 Seatbelt 运行。配置项写入并不等于运行时生效，网络策略需要在目标沙箱模式下实测。Codex 在 Seatbelt 实现中对网络与 UNIX socket 采用显式且最小的放行规则（\`seatbelt.rs:77-110\`）。

**Landlock 在容器中的降级。** Linux 的线程内 Landlock 路径（\`landlock.rs:137-163\`）已被 bubblewrap 双层结构取代，降级为兜底方案；容器缺少 user namespace 等能力时，沙箱强度会下降（\`linux_run_main.rs:159\`）。不应把某一平台的单一机制当作主机制。可复用的组合是：外层用 bubblewrap 构建挂载与命名空间视图，内层用 seccomp 按网络策略过滤系统调用，并为降级路径保留显式告警。

**拒绝检测的启发式误判。** 拒绝检测通过关键词匹配 stderr 与 stdout，业务输出中恰好出现 \`permission denied\` 的正常命令会被误判为沙箱拒绝，从而触发不必要的 escalation 并打断用户（\`denial.rs:50-58\`）：

\`\`\`rust
// sandboxing/src/denial.rs:50-58
const SANDBOX_DENIED_KEYWORDS: [&str; 7] = [
    "operation not permitted",
    "permission denied",
    "read-only file system",
    "seccomp",
    "sandbox",
    "landlock",
    "failed to write file",
];
\`\`\`

关键词匹配只能作为提示，executor 上报的 \`sandbox_denied\` 标志才是可信证据（\`denial.rs:45-72\`）。

**工具表过大。** 每轮请求的工具定义来自 \`model_visible_specs()\`（\`turn.rs:1389-1406\`）。当 MCP 工具全部直接暴露时，工具定义的 JSON 会占用大量上下文。需要控制暴露面：Deferred 工具压缩为少量入口（例如 \`list_tool\`）后再发送给模型（\`spec_plan.rs:352\`）。

## 适用边界与结论

上述结论绑定 Codex 在 2026 年 9 月主分支快照中的具体实现，引用前应以符号名重新定位行号。对比表两侧的证据粒度不同：Codex 到源码，其他实现到 README。SandboxPolicy 实际包含 DangerFullAccess、ReadOnly、WorkspaceWrite 与 ExternalSandbox 四个变体，所谓“三态”指三种本地沙箱语义，ExternalSandbox 表示进程已处于外部沙箱。该分析没有运行跨实现基准，设计意图不能替代实测结论。

可复用的是结构而非代码。沙箱策略分离、审批插入点、拒绝路径不变量与 carveout 规则都以分层和不变量为核心，直接搬运 sandbox-exec 策略则会连同 issue #10390 一类平台问题一起带走。Codex 在记忆维度上的克制同样需要结合场景判断：本地 CLI 中，项目文档与会话历史足以支撑上下文，独立的长期记忆系统会增加复杂度；若目标产品需要跨会话学习，则应参考 Hermes Agent 将记忆与技能作为运行时资产的做法。源码位置均对应 [openai/codex](https://github.com/openai/codex) 仓库。
`;export{e as default};