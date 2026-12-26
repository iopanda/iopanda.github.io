var e=`---
title: Agent 间通信：消息契约、失败传播与协议分工
date: 2026-09-03
category: ai-basics
summary: 分析 Agent 间传递的四类信息、消息模式的工程要素，以及 MCP 与 A2A 的职责分工。
tags: [ai-agent, multi-agent]
keywords: [Agent 间通信, 消息 schema, 幂等重试, 失败传播, A2A 协议]
draft: false
---

多 Agent 系统的协作最终落到消息传递：编排者如何把子任务交给工作者（worker），工作者以什么结构返回结果，接收方超时、返回错误或双方相互等待时如何处理。这些问题的答案构成 Agent 之间的通信契约，其设计质量决定了协作能否被校验、重试与排错。

通信层与协作拓扑承担不同职责。拓扑决定哪些角色参与、任务如何流转；通信层决定消息的内容与格式、超时与重试策略、失败的传播路径，以及跨进程协作所依赖的协议。拓扑决定各个部分能否对接，通信设计决定对接之后能否可靠完成。二者需要在设计阶段分别定义。

## Agent 间传递的四类内容

| 传递内容 | 形态 | 课程助教示例 | 优势 | 代价与风险 |
|---|---|---|---|---|
| 自由文本消息 | 自然语言段落 | 辩论发言、会话式讨论 | 灵活，无需预定义结构 | 接收方需要解析语义；易跑题；易受提示词注入 |
| 结构化结果 | 受模式（schema）约束的 JSON 或字典 | worker 返回的 \`{"ok": true, "scores": [85, 90, 78]}\` | 可校验、可版本化，失败在源头暴露 | 需要预先设计 schema 并维护版本 |
| 共享状态 | 同一份黑板或存储 | 辩论的公共论据板；编排者的 \`carried\` | 全体可见，无需逐条转发 | 可见性难以控制；并发写会冲突 |
| 工具调用权 | 授权对方调用自己的工具 | 编排者把查档案委托给检索员 | 能力复用，无需复制实现 | 权限边界风险 |

自由文本消息以自然语言段落承载信息，设计成本最低，适用于辩论发言、开放讨论等需要灵活表达的场景。其代价是接收方需要解析语义，歧义会直接转化为程序错误，较长的文本也为提示词注入提供了入口。

结构化结果使用 schema 约束的 JSON 或字典，字段、类型与取值范围均可校验，通常作为控制流与业务数据的载体。版本管理是主要成本：新增必填字段会使旧生产方的输出立即失效。

共享状态允许所有角色读写同一份数据，减少逐条转发，但可见性与并发控制需要额外设计；任何写入都可能被其他角色观察到，错误也更容易扩散。工具调用式委托把对方封装的能力当作函数调用，复用了实现与权限，同时扩大了权限边界：被委托方的工具范围与凭证必须显式限定。

一条可操作的划分原则是：参与控制流、参数传递与结果判定的信息使用结构化 schema；自然语言限于摘要、解释与面向人的结论，不承担关键参数。

## 消息模式与字段契约

消息模式需要同时支撑路由、去重、重试与审计。每条消息至少包含 msg_id（全局唯一，用于去重与追踪）、type（request、response 或 event）、sender、receiver、task_id（关联到具体任务）与 payload（业务载荷）；timestamp 用于超时判断与审计。

\`\`\`json
{"msg_id": "m-7f3a9c", "type": "request", "sender": "planner", "receiver": "grader", "task_id": "t-102", "payload": {"answer": "..."}}
\`\`\`

task_id 是最容易省略、后果也最严重的字段。缺少它时，一次超时后的重试会被接收方视为新任务：原请求可能已经执行，只是响应丢失，第二次请求会再次执行，造成重复扣费或重复写入。接收方应按 task_id 去重，并丢弃同一任务内重复的 msg_id。

字段校验应在消息进入信道前完成。与第二章的 require() 一致，缺失字段在源头抛出错误，非法消息不进入队列。schema 需要版本化：字段变更携带版本号，接收方忽略未知字段并按版本分支解析，使新旧消息能够在一段时间内共存。实现可以选择 JSON Schema、pydantic 或 protobuf，字段表同样可以表达契约。

## 超时、重试与失败传播

每个请求都应携带截止时间（deadline）。超时属于协议的一部分，而非异常分支；没有截止时间的请求会让调用方在故障时无限等待。超时后的动作取决于操作是否幂等：纯查询可以重试；有副作用的操作在重试前必须确认前一次未生效，或者由接收方按 task_id 保证同一任务只执行一次。

重试应使用指数退避（例如 0.5 秒、1 秒、2 秒）并设置上限（例如三次），重试时沿用同一 task_id，使接收方能够识别这是同一任务。重试次数与退避间隔需要结合任务的截止时间与预算设定，避免把局部故障放大为延迟与成本问题。

失败必须向上传播并携带原因。错误响应至少包含 status=error、可由程序判断的 code、面向人的 message、retryable 标志与来源任务 task_id；由编排者决定重试、切换策略、降级或终止并上报。最危险的情况是假成功：worker 未检索到数据却生成一个看似合理的数字，使错误绕过所有校验抵达最终用户。假成功的修复通常无法只靠重试完成，需要内容校验、来源标注或人工复核。

## 死锁、活锁与共享状态并发

死锁源于同步调用形成环：A 等待 B 的结果，B 又在等待 A 的结果，双方都无法继续。常见的处理方式有三种：禁止调用成环，消息统一经编排者转发并保持树状拓扑；将同步调用改为异步，发出请求后立即返回，结果到达时再回调；设置全局超时，使任何等待都有上限，超时后至少一方退出。

活锁表现为双方持续重试却不断错开：错误相同，重试时刻也相近，重试波峰彼此碰撞。退避加入随机抖动（jitter）可以打散这种同步。共享状态的并发写入是另一类冲突：两个角色同时修改同一字段时，后写者覆盖先写者，而双方都认为自己的修改已经生效。可选的约束包括版本号、比较并交换、最后写入者胜出，或者禁止两个角色同时写同一份状态。

这些机制与消息模式共享同一套审计要求：每次超时、重试、拒绝与放弃都应留下可追溯的记录。

## 标准协议的分工：MCP 与 A2A

跨团队、跨进程协作需要共同协议。MCP（Model Context Protocol）规范单个 Agent 调用工具与访问数据的方式；A2A（Agent2Agent Protocol）规范 Agent 之间的发现、委托与任务跟踪。两者解决不同层次的问题，可以同时使用。

| 维度 | MCP（Model Context Protocol） | A2A（Agent2Agent Protocol） |
|---|---|---|
| 解决什么 | Agent 与工具、数据之间的连接 | Agent 与 Agent 之间的跨框架互联 |
| 角色模型 | host（客户端）连接 server（工具端） | 客户端 Agent 委托远端 Agent |
| 发现机制 | server 声明工具列表 | Agent Card 暴露于 \`/.well-known/agent-card.json\` |
| 消息格式与传输 | JSON-RPC 2.0 | JSON-RPC 2.0、gRPC、HTTP+JSON（REST）三种绑定；服务器发送事件（SSE）用于流式更新 |
| 任务模型 | 工具调用通常以请求—响应方式完成 | 任务生命周期，包含 submitted、working、input-required、auth-required、completed、failed、canceled、rejected 等状态 |
| 治理 | Anthropic 于 2024 年开源 | Google 于 2025 年 4 月发布，2025 年 6 月捐赠给 Linux Foundation |
| 关系 | Agent 可通过 MCP 接入自身工具 | 正交互补：接工具用 MCP，查找 Agent 用 A2A |

A2A 的三个动作是发现、委托与跟踪：读取对方的 Agent Card，发送任务（task），再通过轮询或 SSE 等待任务进入终态。Agent Card 描述 Agent 的身份、能力、技能与认证方式，是发现阶段的基础；缺少它，调用方无法判断对方能否处理任务，也无法构造合法请求。

一种常见误解是使用 MCP 完成 Agent 间协作。MCP 的调用模型是调用方使用被调用方暴露的能力，缺少任务生命周期与双向状态协商；需要跨组织、跨框架完成任务委托时，A2A 的任务模型更贴近需求。A2A 中的 Agent 可以使用 MCP 接入自身工具。

## 协作轨迹与边界

下面的 agent_channel.py 使用 Python 标准库实现带 schema 校验的消息信道，包含请求方 PlannerAgent、应答方 GraderAgent 以及四个场景：正常往返、首次失败后按同一 task_id 重试、响应超时后上报人工、缺少字段的消息被拒绝。

\`\`\`python
# agent_channel.py —— 04 章动手:两 Agent 消息 schema 与协作轨迹(纯 Python 3 标准库)
import queue
import threading
import time
import uuid

# 消息 schema:「必须携带」字段,缺一个 = 非法消息;result 是可选载荷(error 响应没有它)
SCHEMA = {
    "request":  ("msg_id", "type", "sender", "receiver", "task_id", "payload"),
    "response": ("msg_id", "type", "sender", "receiver", "task_id", "status"),
}

def new_id():
    return uuid.uuid4().hex[:8]

def validate(msg, kind):
    """返回缺失字段列表,空 = 合法(呼应 02 章 require())"""
    return [f for f in SCHEMA[kind] if f not in msg]
class Channel:
    """消息信道:中转、校验并归档一切消息——轨迹(trace)的唯一真相源"""
    def __init__(self):
        self.trace = []        # 完整协作轨迹(3.10.2.7 可观测性雏形)
        self.boxes = {}        # receiver -> 消息队列
        self.lock = threading.Lock()

    def post(self, msg, kind):
        missing = validate(msg, kind)
        if missing:
            raise ValueError("[schema 拦截] %s 缺字段: %s" % (kind, missing))
        self.trace.append(msg)
        with self.lock:
            print("[%s] %-8s -> %-7s task=%s status=%s" % (
                kind, msg["sender"], msg["receiver"], msg["task_id"],
                msg.get("status", "send")))
        self.boxes.setdefault(msg["receiver"], queue.Queue()).put(msg)

    def receive(self, name, timeout):
        """收信:超时返回 None,由调用方决定 重试/降级/上报人工"""
        try:
            return self.boxes.setdefault(name, queue.Queue()).get(timeout=timeout)
        except queue.Empty:
            return None

class GraderAgent:
    """应答方(批改员):批改第三章主观题;latency 模拟耗时,fail_times 模拟前 N 次必失败"""
    def __init__(self, name="grader", latency=0.01, fail_times=0):
        self.name, self.latency, self.fail_times = name, latency, fail_times

    def grade(self, payload):
        text = payload.get("answer", "")
        if "索引" in text and "写操作" in text:
            return {"score": 9, "comment": "要点完整,例证恰当"}
        return {"score": 6, "comment": "缺索引代价(写操作)的讨论"}

    def handle(self, request):
        """构造信封字段齐全的完整响应;在独立线程中执行,模拟远端服务"""
        time.sleep(self.latency)
        resp = {"msg_id": new_id(), "type": "response", "sender": self.name,
                "receiver": request["sender"], "task_id": request["task_id"]}
        if self.fail_times > 0:
            self.fail_times -= 1
            resp.update({"status": "error", "code": "E_SERVICE_BUSY",
                         "message": "批改服务瞬时不可用", "retryable": True})
        else:
            resp.update({"status": "completed", "result": self.grade(request["payload"])})
        return resp

class PlannerAgent:
    """请求方(规划师):发出批改请求,处理 超时上报 / 失败同 task_id 重试"""
    def __init__(self, name="planner", timeout=0.2, max_retry=2):
        self.name, self.timeout, self.max_retry = name, timeout, max_retry

    def ask(self, channel, responder, payload):
        task_id = new_id()     # 一个任务一个 ID:重试沿用,接收方据此去重
        for attempt in range(self.max_retry + 1):
            request = {"msg_id": new_id(), "type": "request", "sender": self.name,
                       "receiver": responder.name, "task_id": task_id,
                       "payload": payload}
            channel.post(request, "request")
            threading.Thread(
                target=lambda: channel.post(responder.handle(request), "response"),
                daemon=True).start()
            resp = channel.receive(self.name, self.timeout)
            if resp is None:
                print("    -> %s: 等 %.2fs 超时,上报人工(task=%s)" % (self.name, self.timeout, task_id))
                return {"final": "pending-human", "task_id": task_id}
            if resp["status"] == "error":
                if resp.get("retryable") and attempt < self.max_retry:
                    print("    -> %s: 失败(%s),同 task_id 重试第 %d 次" % (self.name, resp["code"], attempt + 1))
                    continue
                print("    -> %s: 不可重试,终止上报: %s" % (self.name, resp["message"]))
                return {"final": "failed", "task_id": task_id}
            print("    -> %s: 完成,评分=%s" % (self.name, resp["result"]["score"]))
            return {"final": "completed", "result": resp["result"], "task_id": task_id}

if __name__ == "__main__":
    bus, planner = Channel(), PlannerAgent(timeout=0.2)
    payload = {"answer": "索引相当于目录,能少读数据块;但插入、更新要维护索引,写操作时反而慢",
               "learner": "xiaoming"}

    def demo(title, grader):
        print("== %s ==" % title)
        out = planner.ask(bus, grader, payload)
        print("决策: %s\\n" % out["final"])

    demo("场景 1:正常协作(轨迹见上)", GraderAgent(latency=0.01))
    demo("场景 2:首次失败 -> 同 task_id 重试成功", GraderAgent(latency=0.01, fail_times=1))
    demo("场景 3:响应太慢 -> 超时上报人工", GraderAgent(latency=0.5))
    time.sleep(0.7)  # 等迟到的响应打印完,展示超时后到达的消息仍入轨

    print("== 场景 4:schema 拦截非法消息 ==")
    bad = {"msg_id": new_id(), "type": "request", "sender": "planner",
           "receiver": "grader", "task_id": new_id()}   # 故意缺 payload
    try:
        bus.post(bad, "request")
    except ValueError as err:
        print("被拦截: %s" % err)
    print("\\n本次会话共 %d 条消息入轨(非法消息 0 条)" % len(bus.trace))
\`\`\`

Channel 负责校验、中转与记录，trace 是所有消息的唯一来源；GraderAgent 以 latency 与 fail_times 模拟远端服务的延迟和失败；PlannerAgent 发起请求并处理超时与重试。四个场景分别对应正常协作、同一 task_id 重试成功、超时升级人工与 schema 拦截。

两种修改可以验证关键设计：去掉 task_id 的复用后，两次尝试成为互不关联的任务，接收方无法去重；删除对 retryable 的判断后，不可重试的错误仍会被反复发送，延长失败时间并消耗预算。

本节的协议是进程内的约定，适用于课程助教的单机演示。当 Agent 跨团队、跨服务部署时，消息模式与状态机应升级为 A2A 的 Agent Card 与任务生命周期，工具接入统一到 MCP。迁移可以分阶段进行：先用私有协议验证交互与失败路径，再根据互操作需求接入标准协议，避免为一次性演示引入完整协议栈。

| 症状 | 原因 | 处理 |
|---|---|---|
| 下游拿到消息却解析失败 | 未定义 schema 或版本不一致 | 统一 schema 与版本号；非法消息在源头拦截 |
| 一个 Agent 阻塞，整条链路停摆 | 缺少超时或超时过长 | 每个请求携带 deadline；按幂等性决定重试或上报 |
| 重试后任务重复执行 | 重试未沿用 task_id，或接收方未去重 | 重试沿用 task_id；接收方按任务标识幂等去重 |
| 两个 Agent 相互等待 | 同步调用成环 | 拓扑禁环；同步改异步；设置全局超时 |
| worker 失败，下游却收到成功 | 失败被就地美化 | error 响应携带 code、message、retryable，错误向上传播 |

通信层的验收标准可以表述为：单步失败时，系统整体行为保持可预期。可预期意味着每次重试都有依据、每次放弃都有明确的接收方、每条消息都能在轨迹中找到。

## 要点

- Agent 间传递的内容分为自由文本、结构化结果、共享状态与工具调用权；控制流与参数应使用结构化 schema。
- 消息模式至少包含标识、类型、收发方、task_id 与载荷；schema 校验在源头拦截非法消息。
- 超时、幂等重试与失败传播共同构成可靠通信的前提；error 响应需要携带错误码、可重试标志与来源任务。
- 拓扑禁环、异步化与全局超时用于处理死锁，退避加抖动用于处理活锁。
- MCP 负责 Agent 与工具的连接，A2A 负责 Agent 之间的发现与任务委托，两者互补。
`;export{e as default};