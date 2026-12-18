var e=`---
title: 调度、事件与人工审批的统一流程建模
date: 2026-09-09
category: ai-basics
summary: 定时触发、外部事件触发与人工审批被建模进同一份流程定义，Pause 任务使审批成为可持久化的流程节点。
tags: [framework, workflow, orchestration, kestra, events, automation]
keywords: [定时触发器, Webhook, 轮询触发, 实时触发, 人工审批]
draft: false
---

一条对账流程通常混合三种时间节奏：凌晨两点由时钟自动启动；上游 FTP 出现新文件时立即开始；差异超过阈值时停下等待人工批准。多数团队的实现方式是按节奏分治，由 cron 承担第一种，自建 webhook 服务承担第二种，工单系统承担第三种，中间依靠人工衔接。流程表面可以运行，却散落三处，任何一段出错都需要记得全貌的人解释。

Kestra 将三种节奏写进同一份声明式流程。前两节讨论设计动机与 flow 结构，本节关注机制：schedule 如何按时钟运行，webhook、轮询与实时触发器如何响应外部变化，插件如何把集成变成配置，Pause 如何把人工判断变成流程中的正式节点。

## 定时触发器与日历条件

Schedule trigger 的定义是「runs a flow on a cron schedule with optional calendar conditions」。使用 \`@hourly\` 这类 cron 表达式即可触发，并可叠加日历条件——仅在工作日运行、跳过节假日——此类需求无需在任务内部编写条件判断。

有一处细节需要注意：flow 内可以通过 \`{{ trigger.date }}\` 获取本次触发时间，但该值只在 Schedule trigger 实际触发执行时被填充。手动执行用于调试时它没有取值，依赖该变量计算增量窗口的流程，在测试中应显式传入时间参数，而不是假定存在默认值。

日历条件值得单独说明，因为它与 cron 解决的不是同一层问题：cron 描述周期，日历条件描述该周期中哪些次触发有效。把日历条件放在触发器而非任务逻辑中，流程结构保持不变，是否跳过由触发层决定，事后的执行记录可以区分「未运行」与「运行但未执行任何操作」。

## 事件驱动的三类触发器

事件驱动触发器不参考时钟，而观察外部系统发生的变化。

**Webhook trigger**：「runs a flow in response to an inbound HTTP request」。外部系统通过一个受保护的 URL 触发执行，请求体可用 \`when\` 表达式过滤，例如检查 \`trigger.body\` 中的某个字段，将无关请求挡在流程外。

**Polling trigger**：「runs a flow when new data is detected in an external system」。典型场景是 FTP 出现新文件或数据库新增记录。它以周期性检查为工作方式，因此存在延迟，延迟量级取决于轮询间隔，这是它与 realtime 触发器的根本区别。

**Realtime trigger**：「runs a flow with millisecond latency when an event arrives from a streaming source」。适用于 Kafka、MQTT 等流式系统，事件到达后立即进入流程。

三类之外还有插件提供的触发器，例如 S3 trigger 依据文件到达事件触发，SQS 与 Kafka 触发器依据消息队列中的新消息触发。

对这类触发器，Kestra 会自动把相关文件或消息下载到内部存储（internal storage），并通过 \`{{ trigger.uri }}\` 暴露路径，无需编写专门的下载任务。节省的不只是几行代码，还包括一类常见的时序错误：下载任务与解析任务之间的竞态。

## 插件生态与集成的配置化

README 强调 Kestra 拥有「rich ecosystem of plugins that empower you to run tasks anywhere and code in any language, including Python, Node.js, R, Go, Shell, and more」。结合上一节说明的 \`type\` 字段机制——任务类型是插件贡献的类名，触发器类型使用同一套插件机制——这句话的实际含义变得清晰。

接入新系统通常不需要编写新的对接代码，而是在 YAML 中引用插件提供的 task 或 trigger 类型并填写参数。过去每接入一个系统都要单独立项、排期、编写重试与鉴权逻辑；这些工作依然存在，但落点变成声明中的一行 \`type\` 与若干属性。重试、鉴权、日志与错误处理被插件吸收，集成的成本曲线因此更加平缓，这也是与代码优先框架在实施体验上的主要差异。

## Pause 任务与人工审批建模

人工审批经常被当作流程之外的例外。Kestra 用 \`Pause\` 任务（\`io.kestra.plugin.core.flow.Pause\`）将其变成流程内的一等节点：「Pause workflows for manual inspection before resuming」。围绕这一点，官方列出四个支柱。

**Pause 与 Resume**：流程暂停，等待人工检查后恢复。

**Dynamic Inputs**：\`onResume\` 块定义审批人需要填写的结构化输入——布尔值、字符串、下拉选项——而不是在聊天窗口中回复一句同意。这一点比表面更重要：允许审批人自由填写文本，下游就必须解析自然语言，审计时也无法说明当时批准的是哪个版本的数据；改用布尔值、枚举与固定字段后，审批语义成为机器可读的，后续 \`If\` 分支才有可判定的对象。

**Approval Chains**：将审批路由给指定用户或团队，而不是广播给所有人。

**Audit Logs**：记录谁在何时批准或拒绝了什么，以及理由。

持久性在这里是关键：「Kestra persists execution state (including PAUSED state) in the database, so a paused execution survives server restarts and stays PAUSED until you manually resume it」。审批可以挂起数天甚至数周而不丢失，服务器重启也不影响。企业版的 \`HumanTask\` 还能在 \`Pause\` 之上增加访问控制，将审批权限限定到指定用户或 RBAC 分组。

审批之后的分支采用标准做法：用 \`If\` 任务检查 \`onResume\` 中捕获的决定，例如 \`approved\` 是否为真，再走向不同下游逻辑。配合 Slack、Teams、Email 通知并附上直达该次执行的链接，相关人员即可知道有待处理事项。

## 三类节奏的组合边界

拆分来看，schedule 回答按什么时间节奏自动运行，webhook、polling 与 realtime 回答外部系统发生何种变化时应立即反应，Pause 与 HumanTask 回答流程走到某一步时是否应先等待人工确认。

三者叠加后，automation 一词才在 Kestra 的意义上成立：它既不是单纯的定时任务，也不是单纯的事件响应，而是把时间、外部事件与人工判断收进同一份可读、可版本化的声明。

反过来，如果自动化中只出现一种节奏，则不必为了统一而引入整套平台。统一接口的收益来自分散，来自那些无人能说清流程究竟运行在何处的场景。
`;export{e as default};