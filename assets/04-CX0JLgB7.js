var e=`---
title: Observability and deployment boundaries of Prefect
date: 2026-09-09
category: ai-basics
summary: How self-hosted Prefect and Cloud divide governance, how the database and work pool choices shape deployment, and where the engineering boundary lies.
tags: [framework, workflow, orchestration, prefect, operations]
keywords: [self-hosted server, PostgreSQL, work pool, hybrid deployment, durable execution]
draft: false
---

Prefect stores run state in a database, and its observation UI, retries, scheduling and event handling all build on that record. Deploying Prefect therefore reduces to three questions: where state is written, how execution environments attach, and who owns organizational governance. A self-hosted server and Prefect Cloud share the orchestration core, while the differences sit in governance and operational responsibility. The choice between SQLite and PostgreSQL, and between hybrid and push work pools, determines how the system behaves across multiple machines and teams.

## The operational surface is a state record

The Prefect documentation describes a self-hosted server and Prefect Cloud as sharing a common set of capabilities. When a self-hosted server starts, database migrations run automatically and the schema is managed by Alembic. The database holds flow and task run states, run history, logs, deployments, concurrency limits, variables, artifacts, work pool state, events and automations.

That record accounts for every promise the orchestrator makes: whether a restart resumes work, whether a failed step can be located, and whether the previous day's flow is stuck or still running. The operations interface is not an accessory; it is the precondition for trusting the state record. Locally, \`prefect server start\` exposes run state at \`http://localhost:4200\`, with a lower entry cost than Airflow.

## Governance split between self-hosting and Cloud

Core orchestration is shared across the two deployment styles. Cloud adds organization-level capabilities: role-based access control (RBAC), audit logs and single sign-on (SSO). The decision to use Cloud therefore rests on governance needs: whether the team must record who changed a deployment and when, and whether it needs a unified identity system and access audit. Whether a flow can run is not part of the answer.

Version compatibility is a second constraint. The documentation states that old clients can connect to new servers, while new clients may be incompatible with old servers; the REST API keeps adding fields, and a mismatch usually returns HTTP 422. A self-hosted team should confirm that the server version has caught up before upgrading clients, which makes the order server-first and client-second.

## Database selection and write model

SQLite is the default, suited to lightweight single-server deployments and requiring almost no configuration. PostgreSQL targets production, high availability and multi-server deployments; it requires version 14.9 or newer, with the \`pg_trgm\` extension installed and enabled.

The choice depends on whether a single process writes state. A local debug session, a personal project or a one-off CI run is well served by SQLite. When several machines or workers write to the same tables, or when backups and failover are required, the SQLite file lock becomes the first bottleneck. Most of the migration cost comes from a change in operational responsibility rather than data volume: moving from single-server to multi-server brings backups, connection pooling, extension installation and version compatibility into routine maintenance.

## Work pools separate definition from execution

The documentation compares a work pool to a pub/sub topic: an intermediate layer that separates where a flow is defined from where it actually runs. Work pools come in two styles. A hybrid or pull pool requires the team to run workers; the workers poll the pool and submit work to its own infrastructure. A push or managed pool requires no worker: Prefect sends the run request directly to configured serverless infrastructure, such as Cloud Run push, ECS push, or Prefect-managed environments.

This layering lets the same flow code move from local debugging to production by switching work pools, while the interface seen by callers stays the same even though the underlying mechanism may poll or push. The value is that environment differences collect in one place: a flow running on Kubernetes and a flow running on a laptop should differ in the work pool and its infrastructure settings, not in conditional branches scattered through the code.

The cost is one more layer of configuration to maintain. Whether a worker is alive, whether the queue is backing up and when infrastructure credentials expire were concerns that a deployment script used to hide; they now surface in the work pool layer. A push work pool removes the worker and transfers the associated responsibility to the cloud provider's managed service.

## Engineering boundaries

Prefect starts from turning existing scripts into production workflows. Three situations favor other tools. When a process needs to wait for long periods, span manual approvals or continue across external events, Temporal's durable execution semantics are more formal. When the main work is scheduling and operating a large set of stable batch DAGs, Airflow has greater maturity and a more complete operations interface. When the core requirement is lineage and governance over data assets, Dagster's asset-first model fits more naturally.

The judgment can be written as the system's subject: flexible movement between local, container, Kubernetes and serverless execution, event-driven alerts and automated responses, and no requirement yet for enterprise durable execution or asset governance leave Prefect in a stable position.

| Question | Conclusion |
|---|---|
| Self-hosted vs Cloud | Shared orchestration core; Cloud adds RBAC, audit logs and SSO |
| Database choice | SQLite for lightweight single-server use; PostgreSQL for production, HA and multi-server |
| Value of work pool layering | Separates where a flow is defined from where it runs |
| Main boundary | Durable execution and asset lineage are not its first target |

## Takeaways

- A self-hosted server and Cloud share the orchestration core; Cloud's increment is organizational governance.
- The database choice follows the number of writer processes and operational requirements; PostgreSQL needs version 14.9 or newer and \`pg_trgm\`.
- Work pools decouple definition from execution; the push style transfers worker operations to a managed service without eliminating the responsibility.
- Client and server compatibility is one-way, so the upgrade order is server first and clients after.
- Prefect fits the path from scripts to production workflows; durable execution, batch scheduling and asset governance belong to Temporal, Airflow and Dagster respectively.
`;export{e as default};