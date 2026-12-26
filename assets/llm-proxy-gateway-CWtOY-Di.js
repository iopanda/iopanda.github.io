var e=`---
title: LLM Proxy：一个配置驱动的大模型 API 代理网关
date: 2026-04-06
category: tech-notes
summary: 介绍配置驱动的LLM代理网关LLM Proxy，说明其如何统一API密钥、重写模型名并完成多协议翻译，附本地与Kubernetes部署及使用案例。
tags: [AI基础设施, API网关, 开源项目, Go]
keywords: [LLM Proxy, 协议翻译, 配置驱动, Claude Code, 模型路由]
draft: false
---

---

## 背景

过去一年，大模型工具链爆炸式增长。开发者手边同时跑着 Claude Code、Cursor、Codex CLI、各类 OpenAI SDK 客户端……每个工具背后可能对接不同的模型提供商，使用不同的 API 协议。

与此同时，企业内部也在快速建设 AI 基础设施：需要统一管理 API Key、控制模型访问权限、在不同提供商之间灵活切换，还要保证对业务侧完全透明——业务代码一行不改。

在这个背景下，一个轻量、可配置、协议感知的 LLM 代理网关的需求变得越来越清晰。

---

## 痛点

### 1. 多客户端 × 多协议，接口不兼容

| 客户端 | 使用协议 |
|--------|---------|
| Claude Code | Anthropic Messages API |
| Codex CLI (2025) | OpenAI Responses API |
| 大多数 OpenAI SDK | OpenAI Chat Completions API |
| AWS SDK | AWS Bedrock InvokeModel |

这些协议的请求/响应结构差异显著。想用 Claude Code 调用 GPT-5？想用 OpenAI SDK 调用 Claude？在没有代理层的情况下，你需要修改客户端代码，或者维护多套对接逻辑。

### 2. API Key 分散管理，难以控制

每个开发者或服务直接持有上游 API Key，一旦泄露或人员变动，轮换成本极高。没有统一的入口，就没有统一的管控。

### 3. 模型切换需要改代码

业务代码硬编码了模型名称（如 \`gpt-5\`），当需要切换到更便宜或更强的模型时，必须修改代码并重新部署。

### 4. 缺乏统一的可观测性入口

请求分散发往各个上游，无法在一处看到调用量、错误率和延迟，排障困难。

---

## 解决方案：LLM Proxy

**LLM Proxy** 是一个用 Go 编写的轻量级反向代理，专为 LLM API 设计。它的核心思想是：**所有行为由一个 YAML 配置文件驱动，不需要改代码**。

### 核心能力

#### 纯代理模式

透明转发请求，只做两件事：

- **重写模型名称**：客户端发 \`gpt-5-proxy\`，上游收到 \`gpt-5\`
- **替换 Auth Token**：统一由代理持有上游 Key，客户端无需感知

\`\`\`
客户端                         LLM Proxy                     上游 API
────────────────────────────────────────────────────────────────────
POST /openai/v1/chat/completions   →    POST /v1/chat/completions
model: "gpt-5-proxy"               →    model: "gpt-5"
Authorization: Bearer <客户端token>  →    Authorization: Bearer <配置的token>
\`\`\`

#### 协议翻译模式

当 \`incoming_dialect\` 和 \`upstream_dialect\` 同时配置时，代理在请求/响应链路上完成协议转换：

\`\`\`
Claude Code (Claude协议)  →  LLM Proxy  →  OpenAI API (OpenAI协议)
     ↑                                              ↓
     └──────────── 响应翻译回 Claude 协议 ───────────┘
\`\`\`

翻译流程：

1. 将入站请求解码为**协议无关的规范格式（Canonical）**
2. 将规范格式编码为上游所需的协议格式
3. 将上游响应解码回规范格式
4. 将规范格式编码为客户端期望的协议格式

流式响应（SSE）**逐事件翻译**，全程无整体缓冲，延迟极低。

### 支持的 API 协议

| Dialect ID | API | 典型客户端 |
|---|---|---|
| \`openai-chat\` | Chat Completions \`/v1/chat/completions\` | OpenAI SDK、大多数兼容客户端 |
| \`openai-responses\` | Responses API \`/v1/responses\` | Codex CLI (2025) |
| \`claude\` | Messages API \`/v1/messages\` | Claude Code、Anthropic SDK |
| \`bedrock\` | AWS Bedrock InvokeModel | AWS SDK |

### 路由完全配置驱动

启动时根据配置文件中唯一的 \`frontend_base_url\` 值**动态注册路由**，新增提供商无需修改代码，只需加一条配置。

---

## 快速上手

### 本地运行

**第一步：克隆并编译**

\`\`\`bash
git clone https://github.com/iopanda/llm-proxy.git
cd llm-proxy
go build -o llm-proxy ./cmd/server
\`\`\`

**第二步：编写配置**

\`\`\`yaml
# config/config.yaml
server:
  port: 8080

models:
  # 纯代理：转发 OpenAI 请求，替换模型名和 Token
  - frontend_model_name: gpt-5-proxy
    frontend_base_url: /openai
    backend_model_name: gpt-5
    backend_base_url: https://api.openai.com
    backend_api_key: "sk-..."
    backend_auth_header: Authorization
    backend_auth_schema: Bearer

  # 协议翻译：让 Claude Code 调用 GPT-5
  - frontend_model_name: GPT-5
    frontend_base_url: /claude-compat
    frontend_dialect: claude
    backend_model_name: GPT-5
    backend_base_url: https://api.openai.com
    backend_api_key: "sk-..."
    backend_auth_header: Authorization
    backend_auth_schema: Bearer
    backend_dialect: openai-responses
\`\`\`

**第三步：启动**

\`\`\`bash
./llm-proxy --config config/config.yaml
\`\`\`

> 📸 **[截图位置：启动日志，显示已加载的模型和注册的路由]**

**第四步：配置客户端**

将客户端的 Base URL 指向代理：

\`\`\`
http://localhost:8080/openai      # OpenAI 客户端
http://localhost:8080/claude-compat  # Claude Code
\`\`\`

> 📸 **[截图位置：Claude Code 配置指向代理的界面]**

---

### Docker 运行

\`\`\`bash
docker build -t llm-proxy:latest .

docker run -p 8080:8080 \\
  -v $(pwd)/config/config.yaml:/app/config/config.yaml \\
  llm-proxy:latest
\`\`\`

> 📸 **[截图位置：Docker 运行成功的终端输出]**

---

### Kubernetes（Helm）部署

\`\`\`bash
helm install llm-proxy ./deployments/helm/llm-proxy \\
  -f my-values.yaml
\`\`\`

健康检查端点 \`/healthz\` 已内置，Helm chart 的 liveness/readiness probe 默认指向该端点。

生产环境建议通过 Kubernetes Secret 管理 API Key，避免明文写入 \`values.yaml\`：

\`\`\`bash
kubectl create secret generic llm-proxy-tokens \\
  --from-literal=openai-token=sk-your-token
\`\`\`

> 📸 **[截图位置：kubectl get pods 显示代理正常运行]**

---

## 使用案例

### 案例一：团队统一 API Key 管理

**场景**：10 个开发者都需要调用 Claude API，但不想每人持有一个 Key。

**方案**：
- 部署一个 LLM Proxy，\`backend_api_key\` 填入团队的 Claude Key
- 开发者配置客户端指向代理，使用任意占位符作为 Token（或留空）
- 所有请求由代理统一鉴权转发

**效果**：Key 集中管理，随时可以轮换，开发者无感知。

---

### 案例二：用 Claude Code 调用 GPT-5

**场景**：Claude Code 只支持 Anthropic Messages API，但你想用它来驱动 GPT-5。

**配置**：

\`\`\`yaml
- frontend_model_name: GPT-5
  frontend_base_url: /claude-compat
  frontend_dialect: claude
  backend_model_name: GPT-5
  backend_base_url: https://api.openai.com
  backend_api_key: "sk-..."
  backend_auth_header: Authorization
  backend_auth_schema: Bearer
  backend_dialect: openai-responses
\`\`\`

**Claude Code 配置**：

\`\`\`
ANTHROPIC_BASE_URL=http://localhost:8080/claude-compat
ANTHROPIC_API_KEY=any-placeholder
\`\`\`

> 📸 **[截图位置：Claude Code 成功通过代理调用 GPT-5 的对话界面]**

---

### 案例三：OpenAI SDK 客户端调用 Claude

**场景**：现有代码基于 OpenAI SDK，想在不改代码的前提下切换到 Claude。

**配置**：

\`\`\`yaml
- frontend_model_name: claude-sonnet
  frontend_base_url: /openai-compat
  frontend_dialect: openai-chat
  backend_model_name: claude-3-5-sonnet-20241022
  backend_base_url: https://api.anthropic.com
  backend_api_key: "sk-ant-..."
  backend_auth_header: x-api-key
  backend_auth_schema: ""
  backend_dialect: claude
\`\`\`

**客户端只需改一行**：

\`\`\`python
client = OpenAI(base_url="http://localhost:8080/openai-compat", api_key="any")
response = client.chat.completions.create(model="claude-sonnet", ...)
\`\`\`

> 📸 **[截图位置：Python 脚本运行输出，实际调用了 Claude]**

---

### 案例四：模型灰度切换

**场景**：线上跑着 \`gpt-5\`，想悄悄切换到 \`GPT-5\` 做 A/B 测试，客户端零改动。

只需修改配置文件中的 \`backend_model_name\`，重启代理，业务代码完全不感知。

---

## 技术亮点

| 特性 | 说明 |
|------|------|
| **零框架依赖** | 仅用 Go 标准库 \`net/http\`，二进制极小，启动极快 |
| **SSE 流式透传** | 逐 chunk 转发，支持协议翻译下的流式响应，延迟不损失 |
| **规范化中间层** | 翻译通过 Canonical 类型解耦，新增协议只需实现一个 Dialect 接口 |
| **配置热更新友好** | 路由动态注册，新增模型只改配置，不改代码 |
| **K8s 原生** | 内置 \`/healthz\`，Helm chart 开箱即用 |
| **资源占用极低** | 默认 100m CPU / 64Mi Memory，适合 sidecar 或共享集群部署 |

---

## 项目地址

\`\`\`
https://github.com/iopanda/llm-proxy
\`\`\`

欢迎 Star、提 Issue 或贡献代码。

> 📸 **[截图位置：GitHub 仓库首页]**
`;export{e as default};