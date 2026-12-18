var e=`---
title: Envoy AI Gateway 与 LiteLLM、Apache APISIX、LocalAI 的定位差异
date: 2026-09-03
category: ai-basics
summary: 从产品出发点与主导机制两个维度比较四款网关类产品，说明它们各自所处的层级与适用条件。
tags: [ai-tooling, envoy-ai-gateway]
keywords: [Envoy AI Gateway, LiteLLM, Apache APISIX, LocalAI, AI 网关, 平台治理]
draft: false
---

把四个项目的标志并列画进同一张 AI 接入架构图并不困难：它们都能位于应用与模型之间，都自称网关，箭头的画法也相同。进入选型阶段后，这张图会产生误导，同一句「统一入口」在四家所指的对象并不相同。差别在于各自成长起来的问题：LiteLLM 面向应用与多模型 SDK 的适配，Envoy AI Gateway 把生成式 AI 流量纳入 Envoy Gateway 的平台体系，Apache APISIX 从成熟的云原生 API 网关向 AI Gateway 延展，LocalAI 则负责模型在本地或私有环境的运行。

## 出发点与定位对照

| 维度 | Envoy AI Gateway | LiteLLM | Apache APISIX | LocalAI |
|---|---|---|---|---|
| 产品出发点 | 把 GenAI 流量纳入 Envoy Gateway 体系 | AI 原生模型统一入口 | 云原生 API 网关向 AI Gateway 延展 | 本地自托管 AI 引擎 |
| 主导机制 | 网关策略与控制面/数据面 | Provider 抽象与统一 API | API 治理与插件化流量控制 | 模型运行与统一本地 API |
| 主要服务对象 | 平台团队、Kubernetes 团队、企业 AI 平台 | AI 应用团队、平台初创团队 | 已有 API 网关传统的大型组织 | 私有化与本地推理团队 |
| 最自然的环境 | Kubernetes 与 Envoy Gateway | 任意可部署代理的环境 | 云原生 API 基础设施 | 本地机器或私有服务器 |
| 强项 | 两层网关、控制面与数据面、平台一致性 | 快速统一多 Provider、预算、回退与虚拟密钥 | 将 AI 并入既有 API 网关治理 | 在自有环境中运行模型 |
| 主要短板 | 学习曲线与平台门槛较高 | 偏 AI 接入层，治理深度取决于组织 | AI 原生体验不及前两者直接 | 不擅长多 Provider 平台治理 |

该表应先看主导机制一行：Envoy AI Gateway 是网关策略与控制面、数据面，LiteLLM 是 Provider 抽象与统一 API，APISIX 是 API 治理与插件化流量控制，LocalAI 是模型运行本身；主导机制不同，强项与短板随之形成。按功能清单比较容易陷入死胡同，更有区分度的问题是产品默认站在谁的立场上解决问题：面向应用开发者的产品回答接入速度，面向平台团队的产品回答入口能否被统一管理与审计。

## 与应用侧接入层的比较

Envoy AI Gateway 与 LiteLLM 重叠最多：两者都希望统一 AI 请求入口，都支持多 Provider 与多后端，都提供路由、故障处理与治理能力，仅看功能容易得出功能相近的结论。

区分它们的是出发点。LiteLLM 处理「AI 应用如何快速统一十余家模型接口」，服务急于上线的应用团队；Envoy AI Gateway 处理「组织的网关体系如何吸收 AI 流量」，服务已有 Kubernetes 与 Envoy 平台的团队。需要快速统一十余家 SaaS 模型接口或强调 OpenAI 兼容生态时，LiteLLM 更顺手；已有 Envoy、Gateway API 与 Kubernetes 平台体系，或强调入口分层与自托管集群治理时，Envoy AI Gateway 更自然。

## 与既有 API 网关的比较

Envoy AI Gateway 与 Apache APISIX 属于平台路线内部的比较。APISIX 的起点是成熟的云原生 API 网关，随后明确向 AI Gateway 扩展；Envoy AI Gateway 更垂直地建立在 Envoy Gateway 之上，围绕生成式 AI 流量对资源与能力单独建模。

APISIX 先有 API 网关、再为 AI 腾位置，Envoy AI Gateway 则把 AI 视为需要单独建模的流量类型。已深度采用 APISIX 的组织沿增量路线演进通常更平顺；技术重心位于 Envoy 与 Gateway API 体系的组织，采用 Envoy AI Gateway 少一层概念转换。

## 与模型运行层的区分

LocalAI 与 Envoy AI Gateway 不属于同层竞品，而处于相邻层。LocalAI 解决模型如何在本地或私有环境运行，Envoy AI Gateway 解决模型请求如何经平台级入口治理。一个向下管理算力与推理，一个向上管理入口与策略。两者可以叠加：LocalAI 作为后端模型服务，Envoy AI Gateway 作为入口治理与路由层。痛点在 GPU、模型运行与私有推理性能时应优先考察 LocalAI；痛点在多集群、多入口、安全与流量治理时才涉及 Envoy AI Gateway。

## 竞争优势与不适用的条件

Envoy AI Gateway 的竞争优势不在于「具备 AI 功能」，四个项目都具备。它强在把 AI 流量纳入现有网关语义、控制面与数据面的拆分、资源模型清晰、对自托管模型集群的支持，以及与平台团队分工方式的匹配。以下情况通常不应优先选择它：缺少 Kubernetes、Envoy 与 Gateway API 基础；目标只是快速统一数个 SaaS Provider；需求主要是本地模型运行而非入口治理；项目仍处于产品价值验证阶段。

平台团队能力强并不自动意味着应选 Envoy AI Gateway：平台能力强与当前问题正好位于平台层是两件事。若最紧迫的痛点是快速接入多 Provider、试验模型并给应用团队统一接口，LiteLLM 可能更早见效；是否引入取决于当前成本最高的复杂度落在接入速度还是平台治理上。
`;export{e as default};