var e=`---
title: Envoy AI Gateway 的资源模型与流量治理
date: 2026-09-03
category: ai-basics
summary: 说明 AIGatewayRoute、AIServiceBackend 与 BackendSecurityPolicy 的职责划分、控制面与数据面结构，以及 token 级限流的实现方式。
tags: [ai-tooling, envoy-ai-gateway, traffic-governance]
keywords: [AIGatewayRoute, AIServiceBackend, BackendSecurityPolicy, token 限流, 控制面与数据面]
draft: false
---

反向代理转发请求本身并不构成设计问题。Envoy AI Gateway 增加的一步，是把「调用方是谁、目标后端是哪个、使用何种凭证」表达为 Kubernetes 对象。这一步决定了它属于平台系统，而非配置脚本。对象化使每项关注点都有归属与成本：新增一个对象，就新增一层需要理解的概念和一处需要维护的引用。

## 三个核心资源的分工

AIGatewayRoute 是入口层资源。它定义客户端看到的统一 AI API，规定路由规则，管理请求与响应在不同 provider schema 之间的转换，并跟踪 LLM 请求成本，例如 token 用量。该能力反映设计取向：网关不把请求透明转发，而是承认不同 provider 的描述存在差异，并在入口层完成归一。统一 API 是承诺，schema 转换是履行承诺的工作。各 provider 的请求结构、响应结构与错误格式并不一致，而客户端需要一套调用代码，中间的翻译必须由某一层承担。

AIServiceBackend 描述一个具体后端：期望的输出 API schema、关联的 Kubernetes Service 或 Envoy Gateway Backend、所引用的 BackendSecurityPolicy。它把「模型服务」从抽象名词变为可治理、可替换、可编排的后端对象。替换价值体现在变更位置上：更换厂商模型或从 SaaS 迁至自托管集群时，修改集中在 backend 层，route 上定义的入口语义保持不变，业务方看到的 API 不变。入口稳定、后端可替换的结构，比在应用配置中硬编码多组密钥更易长期维护。

BackendSecurityPolicy 管理后端的认证与授权。文档列出的能力包括 API Key authentication 与 AWS credentials authentication。安全上下文的位置由此改变：凭证从分散在各应用仓库中的环境变量，转为网关资源之间的关系。凭证的存放位置、读取权限与轮换时机由平台统一回答，不再依赖每个仓库自查。

三者的引用关系为：route 引用 backend，backend 再引用 Service 或 Backend 以及 security policy。路由对象定义入口语义，后端对象定义目标服务，安全策略对象定义凭证与访问方式。其收益是替换后端无需重写接入逻辑，安全策略可独立治理，平台团队与业务团队能够分工，避免在同一份 YAML 中产生冲突。代价同样明确：一份配置变为三份，变更后端需要改动三个对象。团队规模较小时，该成本往往比收益更显著。

## 控制面与数据面的划分

System Architecture 文档将系统划分为两部分。Control Plane 包括 Kubernetes API Server、AI Gateway Controller 与 Envoy Gateway Controller；Data Plane 包括 Envoy Proxy、External Processor 与 Rate Limit Service。

这一划分的解释价值超出技术细节。控制面决定谁可以配置、如何配置以及如何纳入平台治理；数据面决定请求如何流动、如何被观测、如何被限流以及如何被转译。前者属于权限问题，后者属于行为问题。将二者混为一谈，容易得出「它只是一个代理」的错误判断。

划分还为故障定位提供了第一层切分：配置未生效时检查控制面，请求延迟或限流异常时检查数据面。责任边界明确，排查路径才不会集中在单一链路上反复切换。

## 数据面的 AI 感知处理

数据面包含三个角色：Envoy Proxy 处理入口流量，AI Gateway External Processor 承担 AI 相关处理，Rate Limit Service 执行基于 token 的限流。

External Processor 的职责分为三类。请求处理（Request Processing）将请求路由至合适的 provider，执行模型选择与校验，处理 provider 特定的认证，并支持不同的 API 格式。Token 管理（Token Management）跟踪 token 消耗，覆盖流式与非流式响应。Provider 集成（Provider Integration）在不同 provider 格式之间执行转换，并尽量归一响应。

流式响应体现了差异。普通代理面对字节流，转发即可完成；token 消耗则在流式返回过程中逐步累计，统计必须边转发边计算，无法在响应结束后回填。这不是通过追加中间件即可处理的细节，它要求数据面理解 AI 响应的结构。因此，该数据面属于嵌入了 AI 处理逻辑的七层代理，这一处理段构成了普通网关与 AI 网关的实际分界。

## token 级限流的实现与影响

Examples 中包含独立的 token_ratelimit 示例：它使用 Envoy Gateway 的 Global Rate Limit API，配合 AI Gateway 的 \`llmRequestCosts\` 配置，捕获每次请求消耗的 token。

该机制与传统 API 网关的限流存在本质差异。传统 API 通常按请求数限流，一个请求计为一次；AI 流量需要按 token 消耗、模型成本与输出规模治理，因为单个请求的代价可能相差悬殊。大量短请求之和可能低于一次长上下文请求，按 QPS 限流在此类场景中会给出相反的保护方向。

它仍属平台路线，但已经具备 AI 的成本语义，而非把 AI 请求视为普通 HTTP 请求。成本语义进入网关后，配额、预算与计费分摊（chargeback）才有落地位置；缺少这一层，相关讨论最终往往停留在电子表格中。

## 资源边界与团队分工

当入口、后端、安全、限流与可观测性都成为资源并受控制面管理，分工随之形成：平台团队负责 Gateway、Controller 与全局策略；AI 平台团队负责 AIGatewayRoute 与 Backend 模板；安全团队负责 BackendSecurityPolicy 与上游授权模型；业务团队负责将应用接入统一入口。

这构成了它在大型组织中的实际价值：AI 流量得以进入现有分工体系，每类团队负责自身边界内的资源。安全团队无需了解模型选择方式，业务团队无需知道凭证存放于哪个 Secret。资源拆分越清晰，组织收益越大，上手门槛也越高。单体项目看到三个对象，会判断一份 YAML 被拆成三份；平台组织看到的是可由三个团队各自负责的边界。同一设计在不同组织中获得的评价相反，与软件实现本身关系有限。
`;export{e as default};