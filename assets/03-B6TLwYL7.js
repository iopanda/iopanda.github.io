var e=`---
title: Triton 与 TensorRT-LLM、vLLM、KServe 的层次关系
date: 2026-09-04
category: ai-basics
summary: Triton 与 TensorRT-LLM、vLLM、KServe 分属协议、平台、执行与工件四层，用分层视角可厘清选型与排障的边界。
tags: [framework, inference, serving, triton, kserve, vllm, tensorrt-llm]
keywords: [TensorRT-LLM, vLLM, KServe, 推理服务分层, 推理协议]
draft: false
---

选型讨论中常见一个二选一问题：是否采用 Triton，还是直接使用 vLLM。该问题把不同层次的组件放在同一比较维度上。Triton 的 README 与 LLM 入门文档表明，它承担的是托管多种推理后端、并以统一协议与部署模型提供服务的平台角色。据此，Triton 与 TensorRT-LLM、vLLM、KServe 的关系主要是层次关系，而非替代关系。

## 层次划分

将上述组件放入同一架构图，可得到四个层次：协议层、平台层、后端执行层与模型工件层。KServe 定义并维护社区推理协议（V2，即 Open Inference Protocol），同时自身也是 Kubernetes 上的模型服务编排平台；在 Triton 的语境中，与 Triton 直接对齐的是其协议层。Triton 位于平台层，TensorRT-LLM 与 vLLM 位于执行层，模型仓库与版本目录位于工件层。

分层之后，替代关系的问题不再成立：上层不必比下层更快，下层也不必比上层功能更全，二者的评价指标本来就不同。选型中的常见错误，是把不同层次的组件放进同一项性能数字比较。

这种混淆有其原因。这些组件在外部表现相近：都能启动 HTTP 端口、都能服务 LLM、基准测试的横轴都是并发数。仅凭这些表象，容易得出选择其一的结论。当系统只有一个模型、一种后端、一条简单发布流程时，层次差异并不显著；随着模型数量增加、后端种类变多、上线需要审批，层次边界才成为主要问题。

## TensorRT-LLM 的执行层位置

LLM 入门文档指出，Triton 可通过 TensorRT-LLM 的 PyTorch 后端（LLM API）直接服务 Hugging Face 模型；指南给出的当前路径是 LLM API 或 PyTorch 后端，旧式 engine-build 流程不再是首选。

这说明两点。TensorRT-LLM 作为后端执行层由 Triton 托管，二者是包含关系；接入方式也已变化，构建步骤减少，模型迭代节奏更接近常规服务发布。在架构分工上，TensorRT-LLM 面向 NVIDIA 硬件的执行优化，不承担对外协议与治理职责。运维层面需要关注版本匹配：容器镜像、TensorRT-LLM 与 PyTorch 后端的组合应按发布说明选择，不能任意混用。

## vLLM 的定位与纳入方式

vLLM 常被视为 Triton 的替代品。Triton 的 README 与指标文档为 vLLM 后端指标保留了明确位置，说明平台将其视为需要接入的执行引擎。vLLM 在 LLM 原生推理路径上投入较深，Triton 无须重复实现其调度与显存管理，只需将其纳入统一的协议、监控与发布流程。

反向的适用条件同样成立。若系统只有一个 LLM、一条 API、一个维护团队，为统一而增加一层平台，其配置与排障成本可能超过收益。vLLM 也提供 OpenAI 兼容的 HTTP 服务；在 Triton 中通过 vLLM 后端暴露，则将其纳入统一的模型管理与指标体系。两种部署方式对应不同的治理需求。

## 协议层与 KServe 的对齐

README 中的一句说明常被忽略：Triton 的 HTTP/REST 与 gRPC 推理协议基于社区发展的 KServe 协议。这意味着协议层没有采用封闭的自定义接口，而是与更广泛的 serving 生态对齐。按 KServe 协议实现的客户端、网关与编排系统，接入 Triton 时无需另写适配层。协议层的通用性对迁移成本的影响比单次延迟数字更持久，因为众多系统依赖协议而非某一个服务端实现。反之，若平台自行定义一套协议，客户端需为每个服务单独适配，网关与编排系统也难以复用，维护成本会随接入方数量上升。

## 分层视角下的选型与排障

分层清晰后，选型问题转化为三个具体问题：TensorRT-LLM 处于哪一层、vLLM 处于哪一层、平台是否统一到 Triton 与 KServe 的协议面。这些问题的答案互不冲突。一种典型组合是：模型工件保存在仓库中，TensorRT-LLM 与 vLLM 分别服务各自擅长的模型，Triton 在中间处理协议、批处理与指标，对外提供单一的 KServe 风格接口。

分层还带来职责边界的清晰化。分层图的作用在于把选型讨论从组件名称转向接口与职责，使每个候选组件都有明确的放置位置。推理结果异常时先检查模型工件与版本；延迟抖动时先检查后端执行与批处理策略；客户端无法连接时先检查协议层。缺少这张分层图，所有问题都会归入框架选型这一项，排查从第一步就偏离方向。多数系统的瓶颈并非缺少更强的引擎，而是某一层尚未接通。
`;export{e as default};