var e=`---
title: Dagster 的层次结构：资产、算子、作业与资源
date: 2026-09-09
category: ai-basics
summary: 说明 Dagster 中资产、算子、作业与资源四层对象的职责，以及资产定义如何自动给出初始血缘。
tags: [framework, workflow, orchestration, dagster, assets, lineage]
keywords: [数据资产, 算子, 作业, 资源, 数据血缘, 分层结构]
draft: false
---

Dagster 的文档中，asset、op、job、resource 四个概念并列出现，职责却分属不同层次。资产层描述应存在的数据对象及其依赖，算子层承担计算，作业层把计算绑定到执行器，资源层提供对外部系统的访问。理解这一分层直接决定建模方式、排障路径与遗留代码的迁移成本。

日常工作以资产为对象。资产声明产物的地址、来源与计算方式；算子与作业是执行机制；资源负责运行时连接的外部系统。这一顺序颠倒时，代码仍可运行，但心智模型会偏离：资产决策被当成执行配置讨论，执行故障被当成数据定义问题排查。

## 资产定义的组成部分

资产定义由 \`AssetKey\`、上游依赖与计算函数三部分构成。\`AssetKey\` 是 a handle for referring to the asset，即数据对象在系统中的地址；上游依赖说明数据来源；计算函数决定内容如何产生。三部分中只有函数是可执行代码，其余部分均为声明，可以用三元组表示：

$$
a=\\left(\\mathrm{key}(a),\\;D(a),\\;f_a\\right)
$$

\`@multi_asset\` 的文档明确指出，\`my_multi_asset\` 是函数名，不是资产本身；物化 \`asset_one\` 或 \`asset_two\` 时，执行的都是 \`my_multi_asset\`。\`@graph_asset\` 采用相同思路，将多个算子封装为单个资产对外暴露，文档的表述是 encapsulate a series of operations and expose them as a single asset。管道内部可以包含多个步骤，外部只看到一个资产。

多资产函数最能说明这一边界：一个函数产出三张表，三张表各有 key、可分别物化、可挂接不同下游，却共享同一次执行。若把函数当作追踪对象，记录会退化为「哪个脚本运行过」，既无法回答某张表的最近更新时间，也无法只重算其中一张。

## 算子与作业的分工

Dagster 文档将算子定义为 Ops are the core unit of computation in Dagster，并说明 The computational core of an asset definition is an op。资产定义的计算核心是一个算子，这一说法将两层明确连接。多个算子组成图（graph），图通过作业（job）绑定到合适的执行器，可在单进程内执行，也可分发到集群：

> Collections of ops - called graphs - can be bound via jobs to an appropriate executor for single-process execution or distribution across a cluster.

算子层与作业层承担执行职责。设计评审讨论的是表的来源、依赖与责任人，这属于资产层；事故排查关注本次运行中哪个算子失败、执行器将其分配到哪台机器，这属于执行层。用错层次的术语会让结论听起来合理，却无法落实。

## 绕开资产 API 的场景

Dagster 的官方建议较为明确：If you are just getting started with Dagster, we strongly recommend you use assets rather than ops to build your data pipelines。新项目不应从算子起步。

算子与作业的文档面向另一类需求：Dagster users who need to manage existing ops, or who have complex use cases。典型场景有三种。维护早年以算子编写的流水线；需要更细的执行控制，例如 op hooks、op retries、动态或嵌套的算子图；流程本身不生产数据资产，而是一串带副作用的动作。

第三种情况常被忽略。发送通知、调用外部 API、清理缓存等操作不产出可寻址的数据对象，强行包装为资产会缺少 key 与新鲜度语义。此时直接写算子更符合实际情况。

维护遗留流水线的成本也需要评估：代码中若没有资产声明，纳入资产目录前必须补充 key、依赖声明，并把副作用与计算逻辑拆开。这类工作技术难度有限但工作量分散，因此部分团队选择让旧流水线继续停留在算子层，同时避免在新项目中继续沿用。

## 资源抽象与环境差异

资源的定义是 objects used by Dagster assets and ops that provide access to external systems, databases, or services。它解决的核心问题是环境切换：Plug in different implementations in different environments。本地开发连接轻量数据库，生产环境连接 Snowflake 或 BigQuery，资产与算子的代码无需修改，变化的只是运行时注入的实现。资源配置会出现在 Dagster 的配置与启动入口中，便于确认当前连接的是哪个环境中的哪个系统。

判断资源层是否完成，可以观察业务代码中是否仍有 \`if env == "prod"\` 这类分支。连接串、凭证、超时与重试参数应留在资源定义或配置中，业务函数只声明所需能力，不关心背后是本地 SQLite 还是云端数仓。这一约束同时减少测试环境与生产环境的差异。

## 依赖声明与初始血缘

资产定义天然包含上游依赖，因此写下 \`@dg.asset\` 时已经在声明血缘图。无需另行维护「谁产出了谁」的图表，也无需有人记得更新：依赖与计算位于同一文件，修改依赖即修改代码，经过同一次评审。

这是资产优先模型成本最低的部分。血缘不是额外文档，而是声明式产物。字段级血缘、资产目录与责任人记录仍需后续建设，但第一版血缘随定义自动获得，且不会与实现脱节。

练习：列出系统中应被追踪的数据资产与仅作为内部计算步骤的部分，判断环境差异是否已从业务代码中剥离，还是仍分散在条件分支里。

## 要点

- 资产定义由 key、上游依赖与计算函数构成，可执行部分仅为计算函数。
- 算子表示计算单元，作业负责将其绑定到执行器。
- 新项目以资产为主；遗留算子流水线、细粒度执行控制与纯副作用流程可继续使用算子。
- 资源抽象将外部系统实现与业务逻辑分离，并支持按环境替换。
- 资产依赖声明即第一版血缘，随代码一同维护。
`;export{e as default};