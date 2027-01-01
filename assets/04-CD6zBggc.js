var e=`---
title: Agent-to-agent communication: message contracts, failure propagation, and protocol boundaries
date: 2026-09-03
category: ai-basics
summary: How multi-agent systems exchange structured messages, contain failures, and divide responsibility between MCP and A2A.
tags: [ai-agent, multi-agent]
keywords: [agent communication, message schema, idempotent retry, failure propagation, A2A protocol]
draft: false
---

A multi-agent system eventually reduces its collaboration to message passing: how an orchestrator assigns a subtask to a worker, what structure the worker's result must follow, and what happens when a receiver times out, returns an error, or two agents wait on each other. The answers form a communication contract. Its design determines whether collaboration can be validated, retried, and diagnosed.

Topology and communication solve separate problems. Topology decides which roles participate and how work moves between them. The communication layer decides what each message contains, how timeouts and retries behave, how failures propagate, and which protocol supports collaboration across processes. A sound topology establishes that the parts can connect; a sound communication design establishes that they work reliably once connected.

## Four kinds of information exchanged between agents

| Content | Form | Teaching-assistant example | Advantage | Cost and risk |
|---|---|---|---|---|
| Free-text message | Natural-language prose | Debate turns and conversational discussion | Flexible, with no predefined structure | The receiver must interpret meaning; drift and prompt injection become possible |
| Structured result | Schema-governed JSON or dictionary | A worker returns \`{"ok": true, "scores": [85, 90, 78]}\` | Validatable and versionable; failures surface at the source | A schema must be designed and maintained |
| Shared state | One blackboard or store | A debate's shared evidence board; the orchestrator's \`carried\` object | Visible to all roles without forwarding each item | Visibility is hard to control; concurrent writes conflict |
| Tool-call delegation | Authorization to use another agent's tools | Delegating archive lookup to a retrieval agent | Reuses capability without duplicating implementation | Blurs permission boundaries |

Free text carries information in natural-language prose and has the lowest design cost. It suits debate turns, open discussion, and other exchanges that require flexibility. The receiver bears the cost of interpretation: ambiguity turns directly into program errors, and long messages create a wide surface for prompt injection.

Structured results constrain JSON or dictionaries with a schema, so fields, types, and value ranges can be validated. Versioning is the main expense: adding a required field immediately invalidates output from existing producers.

Shared state lets every role read and write one data structure, reducing item-by-item forwarding but requiring explicit control over visibility and concurrency. Any write may be observed by other roles, and errors can spread through the same channel. Tool-call delegation treats an encapsulated capability as a function call. It reuses implementation and permissions but enlarges the permission boundary: the delegate's tool scope and credentials must be restricted explicitly.

Use structured schemas for control flow, parameters, and result judgment; reserve natural language for summaries and human-facing conclusions.

## Message contracts and envelope fields

A message format must support routing, deduplication, retry, and audit. Every message includes at least a globally unique \`msg_id\` for deduplication and tracing; a \`type\` of \`request\`, \`response\`, or \`event\`; \`sender\`, \`receiver\`, and a \`task_id\` that names the task; and a \`payload\` holding business content. A \`timestamp\` supports timeout decisions and auditing.

\`\`\`json
{"msg_id": "m-7f3a9c", "type": "request", "sender": "planner", "receiver": "grader", "task_id": "t-102", "payload": {"answer": "..."}}
\`\`\`

\`task_id\` is the field most often omitted and the most damaging to omit. Without it, a retry looks like a new task to the receiver. The first request may have executed successfully while only its response was lost, so the second request executes a second time, duplicating charges or writes. The receiver should deduplicate on \`task_id\` and discard duplicate \`msg_id\` values within the same task.

Field validation belongs before a message enters the channel. As with \`require()\` from chapter 2, a missing field raises an error at the source and the malformed message never enters the queue. Schemas also need versions: field changes carry a version number, receivers ignore unknown fields and dispatch parsing by version, and old and new messages coexist for a period. JSON Schema, pydantic, or protobuf can express the contract.

## Timeouts, retries, and failure propagation

Every request should carry a deadline. A timeout is part of the protocol rather than an exceptional branch; without a deadline, a caller may wait indefinitely during a failure. The action after a timeout depends on whether the operation is idempotent. A read-only query can be retried. An operation with side effects should be retried only after confirming that the earlier attempt did not take effect, or the receiver should use \`task_id\` to ensure a task executes once.

Retries should use exponential backoff, for example 0.5, 1, and 2 seconds, with a cap of three attempts, and should reuse the same \`task_id\` so the receiver recognizes the work as the same task. Attempt limits and delays need to respect the task's deadline and budget; otherwise a local failure is amplified into latency and cost.

Failures must propagate upward with a reason. An error response includes at least \`status: "error"\`, a machine-readable \`code\`, a human-readable \`message\`, a \`retryable\` flag, and the originating \`task_id\`. The orchestrator decides whether to retry, switch strategy, degrade, or terminate and escalate. The most dangerous outcome is a fake success: a worker retrieves no data but generates a plausible number, and the error passes every check on its way to the end user. Retrying rarely fixes a fake success. Content validation, source attribution, or human review does.

## Deadlock, livelock, and shared-state concurrency

A deadlock arises from a cycle of synchronous calls: A waits for B's result while B waits for A's, and neither can proceed. Three remedies are common. Forbid cycles by routing every message through the orchestrator and keeping the graph a tree. Replace synchronous calls with asynchronous ones, returning immediately after a request and handling the result on arrival. Impose a global timeout so every wait has an upper bound and at least one party abandons it.

A livelock occurs when both parties keep retrying but miss each other: identical errors and similar retry timing cause their retry waves to collide. Randomized jitter in the backoff breaks that synchronization. Concurrent writes to shared state cause a different conflict: two roles modify the same field, the later write overwrites the earlier one, and both believe their change is live. Options include version numbers, compare-and-swap, last-write-wins, or forbidding two roles from writing the same state simultaneously.

These mechanisms share the audit requirement of the message contract: every timeout, retry, rejection, and abandonment needs a traceable record.

## Protocol division of labor: MCP and A2A

Cross-team and cross-process collaboration requires shared protocols. MCP, the Model Context Protocol, specifies how one agent invokes tools and accesses data. A2A, the Agent2Agent Protocol, specifies discovery, delegation, and task tracking between agents. They address different layers and can be used together.

| Dimension | MCP (Model Context Protocol) | A2A (Agent2Agent Protocol) |
|---|---|---|
| Problem solved | Connection between an agent and tools or data | Interoperability between agents across frameworks |
| Role model | A host or client connects to a server | A client agent delegates to a remote agent |
| Discovery | The server declares its tool list | The Agent Card is exposed at \`/.well-known/agent-card.json\` |
| Message format and transport | JSON-RPC 2.0 | JSON-RPC 2.0, gRPC, and HTTP+JSON (REST) bindings; SSE for streaming updates |
| Task model | Tool calls generally finish as request-response exchanges | A task lifecycle includes submitted, working, input-required, auth-required, completed, failed, canceled, and rejected states |
| Governance | Open-sourced by Anthropic in 2024 | Announced by Google in April 2025; donated to the Linux Foundation in June 2025 |
| Relationship | An agent may connect to its tools through MCP | Complementary: MCP for tools, A2A for finding and delegating to agents |

A2A has three actions: discover, delegate, and track. A caller reads the remote Agent Card, sends a task, and waits for a terminal state by polling or SSE. The Agent Card describes the agent's identity, capabilities, skills, and authentication methods, making it the basis of discovery. Without it, a caller cannot tell whether the remote agent can handle a task or how to construct a valid request.

A common misconception is that MCP can handle agent-to-agent collaboration. MCP's invocation model has the caller use capabilities exposed by the callee; it lacks a task lifecycle and bidirectional state negotiation. When tasks must be delegated across organizations or frameworks, A2A's task model is the closer fit. Agents in A2A can use MCP to connect to their own tools.

## Collaboration trace and scope

The \`agent_channel.py\` listing uses the Python standard library to implement a message channel with schema validation. It contains a requesting \`PlannerAgent\`, a responding \`GraderAgent\`, and four scenarios: a normal round trip, a retry after an initial failure using the same \`task_id\`, a timeout escalated to a human, and a malformed message rejected for a missing field.

\`\`\`python
# agent_channel.py — chapter exercise: message schema and collaboration trace for two agents (stdlib only)
import queue
import threading
import time
import uuid

# message schema: the "must carry" fields; one missing = illegal message.
# result is an optional payload (error responses do not have it)
SCHEMA = {
    "request":  ("msg_id", "type", "sender", "receiver", "task_id", "payload"),
    "response": ("msg_id", "type", "sender", "receiver", "task_id", "status"),
}

def new_id():
    return uuid.uuid4().hex[:8]

def validate(msg, kind):
    """Return the list of missing fields; empty means valid (echoes require() from chapter 02)"""
    return [f for f in SCHEMA[kind] if f not in msg]

class Channel:
    """The message channel: relays, validates and archives every message — the single source of truth"""
    def __init__(self):
        self.trace = []        # the full collaboration trace (an early form of observability)
        self.boxes = {}        # receiver -> message queue
        self.lock = threading.Lock()

    def post(self, msg, kind):
        missing = validate(msg, kind)
        if missing:
            raise ValueError("[schema rejected] %s missing fields: %s" % (kind, missing))
        self.trace.append(msg)
        with self.lock:
            print("[%s] %-8s -> %-7s task=%s status=%s" % (
                kind, msg["sender"], msg["receiver"], msg["task_id"],
                msg.get("status", "send")))
        self.boxes.setdefault(msg["receiver"], queue.Queue()).put(msg)

    def receive(self, name, timeout):
        """Receive: returns None on timeout; the caller decides retry / degrade / escalate"""
        try:
            return self.boxes.setdefault(name, queue.Queue()).get(timeout=timeout)
        except queue.Empty:
            return None

class GraderAgent:
    """Responder (grader): grades a chapter 3 free-response answer;
    latency simulates a slow call, fail_times simulates the first N calls failing"""
    def __init__(self, name="grader", latency=0.01, fail_times=0):
        self.name, self.latency, self.fail_times = name, latency, fail_times

    def grade(self, payload):
        text = payload.get("answer", "")
        if "index" in text and "writes" in text:
            return {"score": 9, "comment": "all points covered, examples apt"}
        return {"score": 6, "comment": "missing the cost of an index on writes"}

    def handle(self, request):
        """Build a complete response with every envelope field; runs in its own thread, like a remote service"""
        time.sleep(self.latency)
        resp = {"msg_id": new_id(), "type": "response", "sender": self.name,
                "receiver": request["sender"], "task_id": request["task_id"]}
        if self.fail_times > 0:
            self.fail_times -= 1
            resp.update({"status": "error", "code": "E_SERVICE_BUSY",
                         "message": "grading service briefly unavailable", "retryable": True})
        else:
            resp.update({"status": "completed", "result": self.grade(request["payload"])})
        return resp

class PlannerAgent:
    """Requester (planner): sends the grading request; handles timeout escalation and same-task_id retry"""
    def __init__(self, name="planner", timeout=0.2, max_retry=2):
        self.name, self.timeout, self.max_retry = name, timeout, max_retry

    def ask(self, channel, responder, payload):
        task_id = new_id()     # one ID per task: reused on retry so the receiver can deduplicate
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
                print("    -> %s: timed out after %.2fs, escalating to a human (task=%s)" % (self.name, self.timeout, task_id))
                return {"final": "pending-human", "task_id": task_id}
            if resp["status"] == "error":
                if resp.get("retryable") and attempt < self.max_retry:
                    print("    -> %s: failed (%s), retrying with the same task_id, attempt %d" % (self.name, resp["code"], attempt + 1))
                    continue
                print("    -> %s: not retryable, giving up: %s" % (self.name, resp["message"]))
                return {"final": "failed", "task_id": task_id}
            print("    -> %s: done, score=%s" % (self.name, resp["result"]["score"]))
            return {"final": "completed", "result": resp["result"], "task_id": task_id}

if __name__ == "__main__":
    bus, planner = Channel(), PlannerAgent(timeout=0.2)
    payload = {"answer": "An index is a table of contents, so it reads fewer data blocks; but inserts and updates maintain it, so writes get slower",
               "learner": "xiaoming"}

    def demo(title, grader):
        print("== %s ==" % title)
        out = planner.ask(bus, grader, payload)
        print("decision: %s\\n" % out["final"])

    demo("scenario 1: normal collaboration (trace above)", GraderAgent(latency=0.01))
    demo("scenario 2: first attempt fails -> retry with the same task_id succeeds", GraderAgent(latency=0.01, fail_times=1))
    demo("scenario 3: response too slow -> timeout escalates to a human", GraderAgent(latency=0.5))
    time.sleep(0.7)  # let the late response finish printing: late messages still enter the trace

    print("== scenario 4: schema rejects an illegal message ==")
    bad = {"msg_id": new_id(), "type": "request", "sender": "planner",
           "receiver": "grader", "task_id": new_id()}   # payload deliberately missing
    try:
        bus.post(bad, "request")
    except ValueError as err:
        print("rejected: %s" % err)
    print("\\n%d messages in the trace this session (0 illegal)" % len(bus.trace))
\`\`\`

\`Channel\` validates, relays, and records, and its \`trace\` is the single source of truth. \`GraderAgent\` simulates the remote service through \`latency\` and \`fail_times\`. \`PlannerAgent\` issues requests and handles timeout and retry decisions.

Two modifications expose the critical design choices. Removed \`task_id\` reuse makes the two attempts unrelated tasks that the receiver cannot deduplicate. Removed \`retryable\` handling causes permanent errors to be sent again and again, extending the failure and consuming budget.

The protocol here is an in-process convention suited to the single-machine teaching-assistant demonstration. For deployment across teams and services, move the message schema and state machine to A2A's Agent Card and task lifecycle, and standardize tool access through MCP. Migration can be staged: validate interactions and failure paths with a private protocol, then adopt a standard protocol when interoperability requires it.

| Symptom | Cause | Response |
|---|---|---|
| The downstream receiver cannot parse a message | No schema, or incompatible versions | Agree on a schema and version; reject malformed messages at the source |
| One agent blocks and the chain stops | Missing or excessive timeout | Attach a deadline to each request; retry or escalate based on idempotency |
| A task executes twice after a retry | Retry does not reuse \`task_id\`, or the receiver does not deduplicate | Reuse \`task_id\` on retry; deduplicate on the task identifier |
| Two agents wait for each other | A cycle of synchronous calls | Forbid cycles; make calls asynchronous; impose a global timeout |
| A worker fails while downstream sees success | The failure is rewritten locally into a success | Propagate error responses with \`code\`, \`message\`, and \`retryable\` |

The acceptance criterion for the communication layer can be stated simply: when a single step fails, the system's overall behavior remains predictable. Predictable means every retry has a reason, every abandonment has a named recipient, and every message can be found in the trace.

## Key points

- Agents exchange free text, structured results, shared state, and tool-call authority; control flow and parameters require structured schemas.
- A message format includes identifiers, type, sender, receiver, \`task_id\`, and payload; schema validation rejects malformed messages at the source.
- Timeouts, idempotent retries, and failure propagation are prerequisites for reliable communication; an error response carries a code, a retryable flag, and the originating task.
- Cycle-free topology, asynchronous calls, and global timeouts address deadlock; backoff with jitter addresses livelock.
- MCP connects agents to tools; A2A handles discovery and task delegation between agents. The two are complementary.
`;export{e as default};