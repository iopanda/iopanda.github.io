var e=`---
title: Pi 的设计哲学：不内置清单、信任模型与供应链硬化
date: 2026-09-03
category: ai-basics
summary: 本节说明 Pi 的六项不内置功能、进程全权的信任模型，以及依赖评审、向后兼容策略与示例契约等配套纪律。
tags: [ai-agent, pi-source]
keywords: [最小内核, 不内置清单, 信任模型, 供应链硬化, 项目信任]
draft: false
---

Pi 的自我定位是极简终端编码 harness，核心保持小是手段，其直接产物是一份明确的“不内置”清单：MCP、子代理、计划模式、权限弹窗、后台 bash 与内置 to-do 均被排除在内核之外。这些缺席源自设计决定，并非尚未完成。作者博客与仓库同时交代了这份决定的代价：进程以启动用户的全权运行，进入进程的依赖则经过精确锁定与人工评审。本节从清单、信任模型、供应链控制与开发纪律四个方面说明这组取舍。

## 不内置清单与替代路径

默认情况下，模型只拿到四个工具：

\`\`\`ts
const defaultActiveToolNames = this._baseToolsOverride
    ? Object.keys(this._baseToolsOverride)
    : ["read", "bash", "edit", "write"];
\`\`\`

六项被否定的功能各自附带替代路径。

| 不内置项 | 替代路径 | 出处 |
|---|---|---|
| MCP | 带 README 的 CLI 工具，按需渐进披露 | 作者博客 |
| 子代理 | 通过 bash 自举 \`pi --print\`，或使用 tmux 会话 | 作者博客 |
| 计划模式 | 编写 PLAN.md，配合 \`pi --tools read,grep,find,ls\` 只读探索 | 作者博客 |
| 权限弹窗 | 容器化（三种官方模式），或 permission-gate 扩展示例 | README |
| 后台 bash | tmux | 作者博客 |
| 内置 to-do | TODO.md 文件，或 todo.ts 扩展示例 | 作者博客、扩展文档 |

六项按成本可分为三类。to-do、计划与后台进程属于状态和进程管理，作者认为这些工作应由文件系统、终端与操作系统承担，LLM harness 只负责调用，不负责保管状态。MCP 是一项集成成本，来自协议复杂度与每个会话的 token 开销。子代理与计划模式的隐藏成本是可观测性缺失，作者反复用“zero visibility”描述此类黑盒。

MCP 的成本有具体测量。Playwright MCP 暴露 21 个工具，占用 13.7k token；Chrome DevTools MCP 暴露 26 个工具，占用 18k token；作者称两者在会话开始前就会消耗 7% 到 9% 的上下文窗口。替代方案是带 README 的 CLI 工具，模型在需要时读取说明；若仍需 MCP 集成，可以用 mcporter 将其封装为 CLI。

## 复杂度与可观测性的理由

两条理由贯穿整个设计。复杂度是负债：每个内置功能都需要维护、测试与文档，八成用户用不到的功能只产生成本；将其移除，内核才能保持一个人可以通读的规模。可观测性优先：计划模式中由编排实例派出的子代理不可见，后台 bash 的进程状态无法查询；TODO.md、PLAN.md 与 tmux 会话位于磁盘或终端，作者称他可以获得全部可观测性。

作者以 Claude Code 为对照，将其描述为“一艘 80% 功能都用不上的飞船”，并指出其 system prompt 与工具定义随每次发布变动，影响了自己的工作流。Pi 的系统提示与全部工具定义合计低于 1000 token。与最小 ReAct 骨架相比，四个工具足以闭合循环：read 与 bash 负责观察，edit 与 write 负责行动；其余能力属于增强。Pi 把增强全部移入扩展层，由用户按需组装。

## 信任与安全模型

README 的声明十分直接：“Pi does not include a built-in permission system for restricting filesystem, process, network, or credential access. By default, it runs with the permissions of the user and process that launched it.” 无内置权限意味着进程全权，白名单、参数范围、人工确认与审计这组最小权限控制全部被移出内核。

信任边界记录在 SECURITY.md 中：本地用户账户与 Pi 共享信任域，能修改用户主目录下文件的人通常也能影响 Pi，这类前置写权限不被视为漏洞。提示注入被列入 Out Of Scope，因为 AGENTS.md、代码注释与网页内容都可以注入，文档给出的判断是“this cannot be protected against”。

内核中仅存的护栏是事件，并非策略。项目信任是一个决策点：\`project-trust.ts\` 在项目资源加载之前发出 \`{ type: "project_trust", cwd }\`；只有用户级、全局与 CLI 扩展参与裁决；项目本地的 \`.pi/extensions\` 在被信任前不会加载。安全文档强调信任并非沙箱：它只控制项目资源的加载，不限制模型后续调用工具。默认四工具面是唯一的内置最小权限设置。

作者的论点是：读取数据、执行代码与访问网络三项能力无法在 harness 内同时约束。若数据外泄无法阻止，确认弹窗只增加打断成本，他称之为“security theater”。边界因此外移到容器（Gondolin、Plain Docker 与 OpenShell），人工确认下沉为可选的 permission-gate 示例。代价在于：没有默认护栏时，新用户在不可信仓库中运行 Pi 会直接面临风险。项目信任默认取值为 \`"ask"\`，容器文档承担了主要的安全说明。

## 供应链硬化

运行时权限被完整授予，依赖进入的每一道门则被上锁。对本地 Agent 而言，恶意依赖与恶意仓库是未授权代码仅剩的两条入口。

直接依赖几乎全部锁定到精确版本，并用 overrides 强制传递依赖版本；AGENTS.md 要求直接外部依赖保持精确版本，并将 npm 依赖与锁文件变更视为需要评审的代码。发布物带有 \`npm-shrinkwrap.json\`，由专用脚本维护一份显式白名单；每个包含安装脚本的包都必须登记并写明理由。

\`\`\`js
const allowedInstallScriptPackages = new Map([
    ["@google/genai@1.52.0", "preinstall is a no-op in the published package"],
    ["protobufjs@7.6.5", "postinstall only warns about protobufjs version scheme mismatches"],
]);
\`\`\`

校验是双向的：带安装脚本却不在白名单中的包会报错，要求评审后登记；白名单中已不存在的条目也会报错，要求移除。安装脚本是供应链攻击的主要入口，该白名单把每个脚本都已人工评审这一事实写入构建流程。

外围还有几层控制。安装说明使用 \`npm install --ignore-scripts\`；AGENTS.md 禁止在用户未要求时运行生命周期脚本；CI 以 \`npm ci --ignore-scripts --no-audit --no-fund\` 安装；定时工作流按 cron \`'37 7 * * *'\` 每日运行，执行 \`npm audit --omit=dev --audit-level=moderate\` 检查生产依赖，并以 \`npm audit signatures --omit=dev\` 校验注册表签名；GitHub Actions 按 SHA 固定；pre-commit 钩子默认阻止锁文件提交，除非设置 \`PI_ALLOW_LOCKFILE_CHANGE=1\`。这组控制的逻辑是：运行时权限在哲学上全部放开，依赖入口则全部门控。

## 开发纪律与示例契约

AGENTS.md 记录人与 Agent 共用的开发规则，其中两条最为严格。第一条是“Do not preserve backward compatibility unless the user asks for it.”，配套的版本语义是 minor 版本可以包含破坏性变更。第二条是只使用 Node strip-only 模式可擦除的 TypeScript 语法：不使用参数属性、\`enum\`、\`namespace\`/\`module\` 与 \`import =\`，从而让类型剥离不需要编译期发射，保持零构建的可能性。

示例承担 API 契约。\`examples/extensions/\` 下共有 85 个 \`.ts\` 文件，包含 9 个带目录的复杂示例；\`tsconfig.examples.json\` 将 \`examples/**/*.ts\` 纳入编译，AGENTS.md 也把 examples 列入根配置的检查范围，因此 85 个示例全部经过 tsgo 类型检查，API 一改就会先使示例失败。功能成熟之前留在示例层接受真实使用验证；计划模式、沙箱与子代理都沿这条路径进入仓库。

两条纪律彼此配合：不保向后兼容给内核提供持续简化空间，类型检查的示例保证每次破坏都能被立即发现。

## 边界与要点

这套取舍的边界需要在部署时明确。

| 问题 | 原因 | 处理 |
|---|---|---|
| 将 system prompt 当作安全边界 | Pi 无内置权限，提示词无法抵御注入（SECURITY.md 将其列为 Out Of Scope） | 使用容器等外部边界；不可信仓库先在 Docker 或 Gondolin 中运行 |
| 认为项目信任等于全部授权 | 信任只允许项目资源加载，文档称其“is not a sandbox” | 危险操作仍需容器或 permission-gate 示例 |
| 认为供应链硬化允许随意添加依赖 | 硬化控制依赖来源与安装脚本，扩展代码仍具进程全权 | 只安装可信扩展；带安装脚本的新依赖走白名单评审 |
| 升级 Pi 后扩展或技能失效 | 项目明确不保向后兼容，minor 版本即可破坏 | 将扩展作为独立代码维护，并固定 Pi 版本或跟踪变更日志 |
| 认为不内置 to-do 与计划模式意味着无需规划 | 规划能力保留，状态载体改为文件 | 维护 PLAN.md 与 TODO.md 的版本与更新纪律 |

要点如下。

- 六项不内置功能各有替代路径，覆盖状态管理、协议开销与可观测性三类成本。
- 信任模型把权限边界交给进程、容器与扩展示例，内核只保留 \`project_trust\` 事件与默认四工具。
- 供应链硬化覆盖精确锁版、shrinkwrap 与脚本白名单、\`--ignore-scripts\`、每日 audit 与锁文件门禁。
- 不保向后兼容与可擦除 TypeScript 语法降低内核维护成本，示例类型检查为接口变更提供回归约束。
- 该方案适合能够提供容器隔离的用户；缺少默认护栏时，安全责任全部落在使用者身上。
`;export{e as default};