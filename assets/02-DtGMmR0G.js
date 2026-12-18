var e=`---
title: 声明式工作流的构成：flow、task 与 trigger
date: 2026-09-09
category: ai-basics
summary: flow 作为容器维护修订链，task 分为 flowable 与 runnable 两类，trigger 以统一规则约束所有触发方式。
tags: [framework, workflow, orchestration, kestra, declarative]
keywords: [声明式工作流, flowable task, runnable task, 触发器, 并发控制]
draft: false
---

阅读既有自动化流程时，结构可见性决定理解成本。一种情况是数十行 YAML，自上而下即可看出哪些步骤并行、哪一步等待外部文件、失败后进入哪条分支；另一种是充满装饰器与函数调用的 Python 文件，只能通过运行、查看日志再推测结构。

Kestra 选择前一种。其独特性不在于同时提供 flow、task、trigger 三个概念，而在于三者被收进同一份 YAML，且可由代码编辑器、无代码编辑器与 AI Copilot 同时编辑并保持同步。flow 不是隐藏在框架 API 背后的运行期对象，而是一份可读、可版本化、可交给非工程人员审阅的配置。

## flow 作为容器与修订链

官方定义是「a flow is a container for tasks and their orchestration logic」。它回答三件事：运行哪些任务（what）、何时运行（when）、彼此如何交互（how）。

结构上每个 flow 必须包含 \`id\`、\`namespace\`、\`tasks\`，另有 inputs、outputs、variables、triggers、labels、错误处理、重试、SLA、并发限制等可选项。可选项决定运维语义写在何处——不是散落在外部配置与口头约定中，而是保留在同一份定义里。必选项只保证流程可被识别与执行，可选项负责让流程在生产环境中持续运行；由于位于定义内部，复制环境或迁移部署时不会遗漏其中一半。

版本管理是容易被忽略的部分：「every change to a flow creates a new revision」。草稿修订不会被执行：若最新修订是草稿，手动、定时或事件触发的执行都使用最后一个已发布修订。flow 因此自带类似 Git 的追溯能力，审计变更无需额外接入版本控制系统。

## task 的字段与两类职责

任务核心属性是 \`id\` 与 \`type\`：\`id\` 在 flow 内唯一，\`type\` 是完整的 Java 类名。

任务分为两大类。flowable tasks 不承担重计算，只负责编排：\`Parallel\` 展开并行，\`Switch\` 执行分支，\`Loop\` 循环；官方表述为「these tasks do not perform heavy computation. Instead, they control orchestration behavior」。runnable tasks 执行实际工作：运行 Python 脚本、发出 HTTP 请求、发送通知；官方表述为「unlike Flowable tasks, Runnable tasks perform the actual work — such as file system operations, API calls, or database queries」。

划分看似学术，实际影响排障路径：流程停滞时先判断问题在编排层还是执行层，并行分支未收敛属于前者，脚本超时属于后者。两类任务的日志形态、超时语义与重试行为不同，混谈只能得出「流程不稳定」这类缺乏信息量的结论。

\`type\` 使用完整类名本身即插件机制：每个插件贡献一批任务类型，flow 按名称引用。接入新系统因此通常不是编写适配代码，而是替换 \`type\` 并填写参数，重试、鉴权、日志与错误处理由插件承担。

## trigger 的四条通用规则

触发器的种类持续增加，围绕它们的行为规则则是统一的。

**并发控制**。默认每个 trigger 同时只允许一个活动执行，已有执行结束前后续触发不会启动新的执行，除非显式声明 \`allowConcurrent: true\`。该默认值偏保守，符合多数批处理场景：同一流程的两个实例同时改写同一张表，很少是预期结果。

**条件过滤**。每个 trigger 支持 \`when\` 属性，它是一个在触发时求值的 Pebble 表达式，结果为假则不触发。webhook 场景常见做法是检查 \`trigger.body\` 的某个字段，将无关请求挡在流程之外。

**来源识别**。一个 flow 挂载多个 trigger 时，\`{{ trigger._context.type }}\` 与 \`{{ trigger._context.id }}\` 可以说明本次执行由哪个触发器发起，从而回答故障时的第一个问题。

**失败处理**。触发器失败时默认不产生任何执行，以避免上游抖动引发大量空跑；设置 \`failOnTriggerError: true\` 后才会生成一次带完整日志的失败执行。默认值与显式开启的差别，是在抑制噪声与避免遗漏之间做选择。

四条规则跨类型生效，因此后续增加触发器种类时，运维与调试所依赖的模型不必改变。

## 同一份定义服务的两类角色

定义始终是同一份 YAML，三个编辑入口编辑同一对象并保持同步。分工由此自然形成：工程师撰写与审查 YAML 保证严谨性，业务方在无代码界面调整 schedule 或参数而无需理解底层实现，两方修改后不会互相覆盖。与纯代码框架对比差异明显：Prefect 那类装饰器模式中，流程结构存在于代码语法内，只有阅读代码的人能看到完整形状；在 Kestra 中流程结构本身就是数据。

可读性还使评审具备实际意义。代码优先框架的流程评审常退化为检查函数是否包含缺陷；定义是数据时，评审对象回到结构：分支是否穷尽、并发是否需要收窄、失败后是否有人接手。

一个不够严谨但有效的标准是：请一位不编写代码的同事仅阅读该 YAML，说明流程分几步、哪几步并行、何时等待人工输入。能说清说明抽象成立；说不清通常意味着代码被换成了只有作者能理解的写法。
`;export{e as default};