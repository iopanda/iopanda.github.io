var e=`---
title: Checkpointers, thread IDs, and persistence backend selection
date: 2026-09-03
category: ai-basics
summary: Checkpointers record graph state after every superstep to support recovery and isolation; thread IDs, pending writes, serialization security, and backend choice set the reliability boundary.
tags: [ai-agent, framework, langgraph, checkpoint, postgres, sqlite]
keywords: [checkpointer, thread_id, pending writes, deserialization security, Postgres]
draft: false
---

Drawing the graph determines whether it can run; keeping the graph alive in production depends on the checkpointer. \`langgraph-checkpoint\` defines itself as LangGraph's persistence layer, saving graph state at every superstep to support human-in-the-loop workflows, memory between interactions, and durable execution. It records the state after each step, allows the system to resume from a historical position, isolates sessions, users, and threads, and provides the evidence needed for cleanup, audit, and diagnosis.

The checkpointer therefore functions as a runtime ledger, which makes it fundamentally different from a performance cache. A cache can be rebuilt after loss; a lost ledger leaves the system unable to account for what it executed.

## Threads and snapshots

The documentation treats the thread as a key concept with three parts. \`thread_id\` identifies the thread to which a set of checkpoints belongs. \`checkpoint_id\` names a specific snapshot inside that thread. Both are passed explicitly through the \`configurable\` section of the configuration when invoking the graph, for example \`{"configurable": {"thread_id": "..."}}\`.

This model fits systems with many users, sessions, and multi-turn tasks. A single graph serves many threads, each maintaining its own state evolution, and recovery can return to the most recent checkpoint or to any historical snapshot within the thread.

The engineering value becomes clear only after requirements arrive. Teams usually begin with a chat session and later discover that they also need session isolation, multi-tenant state, restoration to a historical point, and deletion of one user's data. Without a framework contract, those requirements force the team to build a thread model of its own, at a cost that usually exceeds expectations. LangGraph treats threads, configuration keys, and recovery semantics as part of the contract, so these capabilities can be designed in rather than added after an incident.

## Partial success and pending writes

Pending writes are the most easily overlooked and most consequential concept in this layer. When one node in a superstep fails while other nodes have completed, LangGraph saves the pending checkpoint writes of the successful nodes, so recovery need not re-run them.

The mechanism addresses partial success. Without it, a system has two costly options: roll back the whole step and re-run it, or keep notes in application code about which nodes already finished. The first wastes completed work; the second spreads recovery logic across the application where it is difficult to verify. The difference is material for expensive tool calls, slow external interfaces, and nodes with side effects.

Recovery semantics do not remove the risk of repeating a side effect. A recovered state may replay a node, so tools with side effects should be designed as idempotent operations, for example by deduplicating on a business key, instead of relying on the execution count being exactly one.

## Deserialization as a security boundary

Readers of the checkpoint documentation encounter a recurring warning: the default serializer permits deserialization of arbitrary Python types, and new applications should set \`LANGGRAPH_STRICT_MSGPACK=true\` or explicitly restrict \`allowed_msgpack_modules\`.

The warning makes the persistence layer a security boundary as well. If checkpoint data is tampered with, deserialization itself can become a path to code execution. The risk is not unique to LangGraph; any system that deserializes objects has to address it. The difference is that LangGraph documents its restrictions instead of leaving users to discover them through an incident. A security review therefore needs three additional questions: what state is stored, who may write those records, and which types are allowed during deserialization.

## Backend choice and deployment stage

\`InMemorySaver\` suits local experiments, single-process debugging, and unit tests. It is simple and requires no deployment, but its data disappears when the process ends, it offers no real durability, and it cannot be shared across processes or instances.

SQLite targets local development, testing, and lightweight deployment and offers both synchronous and asynchronous implementations. It fits single-machine deployments, local prototypes, small internal tools, and lightly loaded demonstration services. Compared with the in-memory implementation it provides real durability while deployment remains simple; concurrency and scaling are limited, so it is rarely the primary backend for multi-instance production.

Postgres is positioned for durable, long-running workflows and agents. Multi-user production services, long flows, audit-heavy systems, multi-instance deployments, and agent platforms that genuinely need durability are its intended users. Multi-tenant, multi-thread, and multi-instance operation are more natural, and recovery, audit, and history queries are more dependable. The cost is operational complexity: \`.setup()\` must be run on first use, and manually created connections must set \`autocommit=True\` and \`row_factory=dict_row\`, as the documentation stresses, or tables may fail to persist and reading rows may raise \`TypeError\`.

| Situation | Suggested backend | Rationale |
|---|---|---|
| Local experiments, teaching demos | InMemory | fast, zero configuration |
| A small tool running long-term on one machine | SQLite | lightweight, with real durability |
| Single-machine intranet service | SQLite or Postgres | depends on concurrency and governance |
| Multi-user production agent | Postgres | thread isolation, history management, steadier durability |
| Heavy audit and recovery requirements | Postgres | fits the role of an official runtime ledger |

## Deletion as part of governance

The checkpoint interface requires \`.delete_thread()\`. The requirement is easy to skip and directly affects whether a system can be governed: multi-user systems must delete the history of a session or a user, test environments must clear residual state, and compliance obligations may name specific execution traces for removal.

A system that can only store and never delete turns its memory capability into a governance liability. Deletability is a system capability, not after-the-fact cleanup. Backends can be adopted in stages, but the thread model, deletion interface, recovery semantics, and security constraints belong in the design from the first day; otherwise a choice made for convenience becomes an expensive migration later.
`;export{e as default};