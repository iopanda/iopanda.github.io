var e=`---
title: "Prefect 的编排执行单元与部署层次"
date: 2026-09-09
category: ai-basics
summary: 梳理 flow、task、state、deployment 与 work pool 的职责边界，以及 PrefectFuture 对并发执行的显式控制。
tags: [framework, workflow, orchestration, prefect, state, deployment]
keywords: [flow 与 task, flow run 状态, PrefectFuture, deployment, work pool]
draft: false
---

Prefect 将 flow、task、state、deployment 与 work pool 组织为一条从函数定义到远程执行的链路。加装饰器即可获得状态追踪，配置 deployment 后可被调度与远程触发，配置 work pool 后便确定实际执行的基础设施。各层可独立变更，理解职责边界是排查问题的前提：故障出现在哪一层，决定需要检查代码、运行元数据还是集群。

## flow 与 task 的分工

flow 把工作组合为工作流，定义形式是被装饰的 Python 函数。装饰器带来参数校验、重试与超时能力，并自动追踪执行元数据。概念文档的表述是「Metadata about their execution, like each state the flow enters, is automatically tracked」。这些能力在普通脚本中需要手写入参检查、异常重试与运行记录，装饰器将其收拢到同一层。

最小可用的 flow 就是一个函数。文档说明 flow「do not need to call other Prefect tasks or flows, but they can」，编排能力可以随后添加。因此 flow 并非需要手工维护的依赖图；调用关系写在函数体内，执行图由运行时生成，修改调用时无需同步维护第二份描述。

task 的定位由文档给出：「quick, cacheable, retryable, have transactional semantics and are easy to run concurrently」。task 是具备重试、缓存与事务语义的单步执行单元，通常承担一次外部调用、一次数据转换或一个可复用的计算步骤。

## 嵌套 flow 与运行状态

flow 可以调用 task，也可以调用另一个 flow。后一种情况产生嵌套 flow run，文档说明「Nested flow runs block execution of the parent flow run until completion」，且每个嵌套 flow run 会启动自己的 task runner，结束后关闭。编排单位由此分层：flow 管理一次运行的上下文，task 管理单步执行语义，嵌套 flow 管理更大粒度的复用。分层提升组合能力，也增加定位成本：排查时需先区分步骤本身失败、步骤未被调用，还是传入上下文有误。嵌套 flow 的阻塞语义意味着父流程会等待子流程完成；需要异步启动子流程时，应使用其他机制。

flow run 的状态生命周期大致经过 Scheduled、Pending、Running、Completed，也可能进入 Failed、Cancelled 或 Crashed。服务端与客户端期望 flow run 最终到达终态；若执行因人工取消、运行被删除或承载执行的基础设施消失等原因中断，运行可能停留在 Running 等非终态，这种运行被称为 zombie flow run。该术语描述的是服务端记录与执行进程失联的状态，正常耗时较长的运行不属于此类。

终态判定取决于 flow 函数的返回与异常。文档说明「If an exception is raised directly in the flow function, the flow run is marked as \`FAILED\`」；返回 future、state 或普通对象时，则适用单独的终态判定规则。内部 task 失败后，只要 flow 函数正常返回——例如异常被 try/except 捕获——flow run 仍可能被标记为成功。设计容错逻辑时必须明确这条边界，否则监控会显示成功而数据已经出错。把部分失败定义为成功是一种有效选择，但应当显式声明。

## PrefectFuture 与并发控制

默认情况下，直接调用 task 函数是同步的，会阻塞调用方。需要并发执行时，通过 \`.submit()\` 将 task 提交给 task runner，得到 \`PrefectFuture\`。该对象有三项使用要点：将其传给下游 task 时，Prefect 会自动等待并传入解析后的值；需要主动取结果时调用 \`.result()\`，该调用会阻塞，任务失败时默认抛出异常，可用 \`raise_on_failure\` 关闭；\`PrefectFuture\` 必须在 flow 或 task 返回前被显式解析，方式包括 \`return\`、\`.wait()\`、\`.result()\`，或交给 \`wait\`、\`as_completed\` 等工具。

这组语义使并发成为显式选择。写下 \`.submit()\` 表示该段工作需要并行；要求显式解析则避免任务已提交、flow 已返回、工作悬空却没有结果或错误的常见缺陷。

## deployment、work pool 与 worker

deployment 是 flow 的服务端表示，保存「when, where, and how a workflow should run」等元数据，文档同时说明「Deployments do not contain code definitions」。命名约定是「Flow names describe **what** a workflow does; deployment names describe **how, where, or when** it runs」。同一个 flow 可以拥有多个 deployment，从而在不同调度与参数组合下上线。

实际执行位置由 work pool 与 worker 决定。work pool 是「a bridge between the Prefect orchestration layer and the infrastructure where flows are run」。hybrid 或 pull 类型的 work pool 需要 worker；worker 是「a client-side process that checks for scheduled flow runs in the work pool that it matches」。push 或 Prefect 管理的 work pool 不需要 worker，由 Prefect 或云端 serverless 基础设施直接执行。

三层分离使 flow 代码、运行元数据与执行基础设施成为可独立替换的对象。同一份代码从本地迁移到 Kubernetes 时，修改的是 deployment 与 work pool，业务逻辑保持不变。deployment 的数量也会随之增长：季度运行与分钟级运行的区别在于时间、位置与参数，这些正是 deployment 层承载的信息。

## 要点

- flow 管理运行上下文与状态追踪，task 提供重试、缓存与并发执行语义，嵌套 flow 阻塞父流程并提供子流程复用。
- flow run 的终态由函数返回与异常决定，内部 task 失败不一定导致 flow run 失败。
- \`.submit()\` 返回 \`PrefectFuture\`，并发需显式声明，future 在返回前必须解析。
- deployment 保存运行元数据，work pool 与 worker 决定实际执行的基础设施。
`;export{e as default};