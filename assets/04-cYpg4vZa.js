var e=`---
title: Kestra control and data planes: operational boundaries across six roles
date: 2026-09-09
category: ai-basics
summary: How Kestra divides six server roles into control and data planes, why queue-based decoupling supports independent scaling, and where the architecture fits.
tags: [framework, workflow, orchestration, kestra, operations]
keywords: [control plane, data plane, workflow orchestration, queue decoupling, independent scaling, operational boundary]
draft: false
---

A practical test for whether a workflow orchestrator belongs in production is which components can reach user databases and external systems. The more components that can, the shorter the boundary of accountability after a failure and the harder it is to scope an audit. Kestra's architecture documentation answers the question precisely: of its six server roles, only the Worker is permitted to touch user infrastructure.

The design removes direct calls between roles. Messages pass through a queue, and each role can be given more instances independently. That single constraint underpins high availability, fault tolerance and horizontal scaling at the same time.

## Control-plane and data-plane permissions

The six roles split into two planes. Executor, Worker Controller, Scheduler, Webserver and Indexer form the control plane: they coordinate work and advance state, and they do not run user tasks. A system Worker embedded in each Executor handles platform maintenance tasks. The Worker forms the data plane, executing runnable tasks, polling triggers and realtime triggers, and it is the only role that runs task code against user infrastructure.

The value of this split is not the tidiness of the diagram. A control-plane failure does not directly endanger external systems, and the path that reads user data or operates external services narrows to one role. Isolation and audit then target the Worker alone instead of requiring a segment-by-segment review of the entire call chain. If the Webserver could also open a direct connection to production and run SQL, an incident would stop being a traceable path and become a dependency graph that is hard to bound.

## Role responsibilities and deployment shapes

| Role | Responsibility |
|---|---|
| Executor | Drives the execution state machine, consumes execution events and worker results, decides the next step and dispatches work; runs no user code |
| Scheduler | Evaluates schedule, polling and realtime triggers and starts executions; flow triggers are evaluated by the Executor and webhook triggers by the Webserver |
| Worker Controller | The single point workers talk to, dispatching jobs over gRPC and receiving results, logs and metrics |
| Worker | Runs runnable tasks, polling triggers and realtime triggers over gRPC rather than reading the queue, and reads and writes task files in internal storage |
| Webserver | Provides the REST API, UI, live updates and webhook entry points, embedding an Indexer and a Worker Controller by default |
| Indexer | Writes logs, metrics and execution statistics from the queue to the repository, plus audit logs and asset lineage in the enterprise edition; required with every queue backend |

In standalone mode the six roles run as threads in one process. In distributed mode each role runs as its own independently scaled process. Both shapes share the same flow definitions; only the component topology changes. A small team can start on one process and split roles when load justifies it, deferring the architecture decision.

## Queue-only communication and horizontal scaling

Server roles communicate through the queue, the only message channel between control-plane roles apart from the gRPC link to workers. One role emits typed messages onto a named queue and another consumes them.

Workers do not subscribe to the job queue. Each holds a persistent bidirectional gRPC stream to the Worker Controller, which carries job dispatch, results, logs, metrics and kill signals. The open-source edition uses JDBC, a relational database backend, as the default queue; the enterprise edition adds broker-backed options including Kafka, Redis, AMQP, GCP Pub/Sub, NATS and cloud messaging services. Task outputs are stored separately in internal storage and read on demand, so an execution record stays small instead of carrying gigabytes of logs through the queue.

Metrics are exported through Prometheus and OpenTelemetry. \`kestra.queue.message.lag\` is the primary signal of consumer capacity, and it must be enabled explicitly before it is reported. A steadily rising lag means consumers cannot keep up with producers. Recognizing the trend before batches time out makes it possible to locate the lagging role first.

Stateless roles plus queue-only communication are the common precondition for three capabilities. Large-scale flow counts come from scaling roles horizontally. Independent worker scaling comes from the single gRPC connection between workers and the control plane. Hybrid deployment comes from workers needing nothing beyond a reachable Worker Controller endpoint, without entering the control plane's internal network. Workers can run in a cloud, in a private rack, or in both, while the control plane remains one deployment.

## The enterprise edition as an overlay

Kestra describes its enterprise edition as an additive overlay on the open-source core rather than a separate fork. Multi-tenancy, action-based RBAC, identity-provider integration and audit logging arrive by supplying alternative implementations of the same core contracts, and open-source behavior is preserved.

The upgrade path therefore keeps the architecture continuous. Scheduling semantics do not need to be relearned and existing flows do not change behavior; what changes is the strength of permission checks and isolation behind some implementations. The gain is a smaller surface that must be re-verified after an upgrade; migration effort is not the main saving.

## Where the architecture stops

Kestra's positioning documentation defines its own boundaries while describing other tools.

For engines specialized in deep transactional microservice orchestration, such as Temporal and Camunda, the document concedes their strength in their domain while calling them too heavy or too developer-centric for broad company-wide adoption. The assessment carries a commercial interest, but the reverse conclusion holds: when the core requirement is deep durable execution semantics, Temporal is the more direct choice.

For code-first frameworks such as Airflow, the document points to a steep learning curve and heavy operational burden. The boundary runs both ways. When a team is entirely engineering-led and business stakeholders never edit definitions, a mature ecosystem and years of operational experience remain genuine advantages.

Asset lineage and governance are not where declarative YAML is strongest; requirements modeled around data assets fit Dagster more closely. When the goal is simply to make existing Python scripts more reliable, without cross-language or cross-role collaboration, Prefect has the lower threshold.

These boundaries express a difference in design emphasis rather than a ranking of capability. Kestra concentrates complexity in the unified entry point, so the other directions carry less weight.

## Key points

- Six roles split into control and data planes; only the Worker runs task code on user infrastructure.
- Roles communicate only through the queue, while workers exchange jobs and results with the Worker Controller over gRPC.
- Standalone and distributed deployments share flow definitions, and roles scale independently.
- The enterprise edition is an additive overlay that preserves existing behavior and scheduling semantics.
- The architecture targets cross-team, multi-role, multi-integration and long-running approval scenarios rather than deep durable execution or asset governance.
`;export{e as default};