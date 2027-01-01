var e=`---
title: Prefect 的观测与部署边界
date: 2026-09-09
category: ai-basics
summary: Prefect 自托管 server 与 Cloud 的职责划分、数据库与 work pool 的选型，以及由此决定的工程边界。
tags: [framework, workflow, orchestration, prefect, operations]
keywords: [自托管 server, PostgreSQL, work pool, 混合部署, durable execution]
draft: false
---

Prefect 的运行状态集中保存在数据库中，观测界面、重试、调度与事件响应都建立在这份记录之上。部署问题由此确定为状态写在哪里、执行环境如何接入、组织治理由谁承担。自托管 server 与 Cloud 共享编排核心，数据库与 work pool 的取舍决定多机与多团队条件下的运行方式。

## 运营面以状态记录为中心

Prefect 文档将自托管 server 与 Cloud 描述为共享同一套核心能力。启动自托管 server 时，数据库迁移自动执行，schema 由 Alembic 管理。数据库保存 flow 与 task run 状态、运行历史、日志、deployments、并发限制、变量、artifacts、work pool 状态、events 与 automations。

这些记录支撑编排器的全部承诺：重启后能否恢复、失败步骤能否定位、前一天的 flow 是卡住还是仍在运行，都取决于状态表是否完整。运营界面是状态记录被信任的前提。本地执行 \`prefect server start\` 后可在 \`http://localhost:4200\` 查看运行状态，起步门槛低于 Airflow。

## 自托管与 Cloud 的治理分工

核心编排能力在两种部署形态之间共享。Cloud 增加组织层面的能力：基于角色的访问控制（RBAC）、审计日志与单点登录（SSO）。是否采用 Cloud 取决于治理需求：是否需要记录谁在何时修改了哪条 deployment，是否需要统一身份体系与访问审计。流程能否运行并不构成答案。

版本兼容性构成另一条约束。官方说明旧版 client 可以连接新版 server，新版 client 未必兼容旧版 server；REST API 持续新增字段，不匹配时通常返回 422。自托管团队升级 client 前需确认 server 版本已跟上，升级顺序为先 server、后 client。

## 数据库选型与写入模型

SQLite 是默认选项，适用于轻量单机部署，几乎不需要配置。PostgreSQL 面向生产、高可用与多机部署，要求 14.9 及以上版本，并启用 \`pg_trgm\` 扩展。

选型取决于写入状态的是否只有一个进程。单机调试、个人项目或 CI 中的一次性运行，SQLite 足够。多台机器或多个 worker 写入同一张表，或需要备份与故障切换时，SQLite 的文件锁成为首要瓶颈。迁移成本主要来自运维责任变化：备份、连接池、扩展安装与版本兼容进入日常维护。

## work pool 对定义与执行的解耦

官方文档将 work pool 类比为 pub/sub topic：它把 flow 的定义位置与实际执行位置分开。hybrid/pull 需要团队运行 worker，worker 轮询 work pool 并将任务提交到自有基础设施；push/managed 不要求 worker，Prefect 将运行请求推送到配置好的 serverless 基础设施，例如 Cloud Run push、ECS push 或 Prefect 托管环境。

这种分层使同一份 flow 代码通过切换 work pool 从本地调试进入生产，环境差异集中在 work pool 及其基础设施配置，而非散落在代码中的条件分支。

代价是增加一层配置。worker 是否存活、队列是否积压、凭据何时过期，都会在 work pool 层显现。采用 push work pool 省去 worker，同时把相关责任转移给云厂商的托管服务。

## 工程边界

Prefect 的适用起点是将既有脚本升级为生产工作流。流程需长时间等待、跨人工审批或跨越外部事件继续时，Temporal 的持久执行（durable execution）语义更正式；主要工作是大量稳定 batch DAG 的定时调度与统一运营时，Airflow 的成熟度更高；核心需求是数据资产的血缘与治理时，Dagster 的 asset-first 模型更自然。

判断可以写成系统的主语：需要灵活切换本地、容器、Kubernetes 与 serverless 执行环境，需要事件驱动的告警与自动响应，尚未进入企业级持久执行或资产治理阶段，Prefect 的位置较为稳定。

| 关键问题 | 结论 |
|---|---|
| 自托管与 Cloud 的关系 | 核心编排能力共享，Cloud 增加 RBAC、审计与 SSO 等组织治理 |
| 数据库选型 | SQLite 面向轻量单机，PostgreSQL 面向生产、高可用与多机 |
| work pool 分层的价值 | 分离 flow 的定义位置与执行位置 |
| 主要边界 | 不以持久执行或资产血缘为第一目标 |
`;export{e as default};