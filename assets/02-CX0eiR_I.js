var e=`---
title: Envoy AI Gateway resource model and traffic governance
date: 2026-09-03
category: ai-basics
summary: How AIGatewayRoute, AIServiceBackend, and BackendSecurityPolicy divide responsibilities, how the control and data planes are structured, and how token-level rate limiting works.
tags: [ai-tooling, envoy-ai-gateway, traffic-governance]
keywords: [AIGatewayRoute, AIServiceBackend, BackendSecurityPolicy, token rate limiting, control plane and data plane]
draft: false
---

Forwarding a request through a reverse proxy poses no design problem by itself. What Envoy AI Gateway adds is the expression of "who is calling, which backend is targeted, and what credentials are used" as Kubernetes objects. That step places it among platform systems rather than configuration scripts. An object model gives each concern an owner and a cost: every new object adds a concept to understand and a reference to maintain.

## The three core resources

AIGatewayRoute is the ingress resource. It defines the unified AI API visible to clients, sets routing rules, manages translation of requests and responses between provider schemas, and tracks LLM request costs such as token usage. That capability reveals the design stance: the gateway does not forward requests transparently; it acknowledges that providers describe the same interaction differently and normalizes them at the edge. A unified API is a promise, and schema translation is the work that keeps it.

AIServiceBackend describes a concrete backend: the output API schema it expects, the Kubernetes Service or Envoy Gateway Backend it maps to, and the BackendSecurityPolicy it references. It turns "the model service" from an abstract noun into a backend object that can be governed, replaced, and orchestrated. Replaceability shows in where change lands: swapping a vendor model or moving from SaaS to a self-hosted cluster modifies the backend layer, while entry semantics on the route and the API visible to clients remain unchanged. A stable entry point with a replaceable backend is easier to maintain over time than application configuration containing multiple hard-coded credentials.

BackendSecurityPolicy manages backend authentication and authorization. The documented capabilities include API Key authentication and AWS credentials authentication. The location of the security context changes as a result: credentials move from environment variables scattered across application repositories to relationships between gateway resources. Where credentials are stored, who may read them, and when they rotate become questions the platform answers centrally rather than each repository checking itself.

The reference chain runs from route to backend, then from backend to Service or Backend and security policy. The route defines entry semantics, the backend the target service, and the security policy the credentials and access method. The benefit is that replacing a backend no longer requires rewriting integration logic, security policy can be governed independently, and platform and application teams can divide the work without colliding in one YAML file. The cost is equally concrete: one configuration becomes three, and changing a backend touches three objects. For a small team, that cost often outweighs the benefit.

## Control plane and data plane

The System Architecture documentation divides the system into two parts. The control plane contains the Kubernetes API Server, the AI Gateway Controller, and the Envoy Gateway Controller. The data plane contains Envoy Proxy, the External Processor, and the Rate Limit Service.

The distinction matters beyond technical detail. The control plane determines who may configure what and how it enters platform governance; the data plane determines how requests flow and how they are observed, throttled, and translated. The first is a permissions question and the second a behavior question. Treating them as one leads to the incorrect conclusion that this is merely a proxy.

The split also gives incident diagnosis a first cut: configuration failures point to the control plane, slow or throttled requests to the data plane.

## AI-aware processing in the data plane

Three components perform distinct roles: Envoy Proxy handles ingress traffic, the AI Gateway External Processor performs AI-specific work, and the Rate Limit Service enforces token-based limits.

The External Processor has three responsibilities. Request processing routes a request to the appropriate provider, selects and validates the model, handles provider-specific authentication, and supports different API formats. Token management tracks token usage across streaming and non-streaming responses. Provider integration transforms between provider formats and normalizes responses as far as possible.

Streaming responses reveal the difference. A plain proxy sees a byte stream and forwards it. Token consumption accumulates while the response streams, so accounting must proceed alongside forwarding rather than being filled in after the response ends. This is not a detail resolved by appending middleware; it requires the data plane to understand the structure of an AI response. The data plane is therefore an L7 proxy with an embedded AI processing stage, and that stage marks the practical boundary between a general gateway and an AI gateway.

## Token-level rate limiting

The examples include a dedicated token_ratelimit case that uses Envoy Gateway's Global Rate Limit API together with the AI Gateway's \`llmRequestCosts\` configuration to capture the tokens consumed by each request.

The mechanism differs fundamentally from conventional API gateway rate limiting. Traditional APIs are usually limited by request count, with one request counted as one unit; AI traffic needs governance by token consumption, model cost, and output size, because the cost of individual requests can differ by several orders of magnitude. The sum of many short requests may be cheaper than one long-context request, and a QPS limit can protect in the wrong direction.

The approach remains a platform route, but it now carries AI cost semantics rather than treating AI requests as ordinary HTTP traffic. Once cost semantics enter the gateway, quotas, budgets, and chargeback have a place to land.

## Resource boundaries and team division

When ingress, backend, security, rate limiting, and observability are all resources managed by a control plane, division of labor follows: platform teams own the Gateway, controllers, and global policy; AI platform teams own AIGatewayRoute and backend templates; security teams own BackendSecurityPolicy and the upstream authorization model; application teams connect their applications to the unified endpoint.

The practical value in a large organization is that AI traffic enters an existing division of labor, each group owning its own boundary: security teams need not know how models are selected, and application teams need not know which Secret holds a credential. Clearer boundaries raise both organizational value and the entry bar; a single-service project sees one YAML file split into three, while a platform organization sees boundaries three teams can own.
`;export{e as default};