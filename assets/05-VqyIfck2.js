var e=`---
title: Course-assistant automation: declarative orchestration of multi-rhythm workflows and human approval
date: 2026-09-09
category: ai-basics
summary: A course-assistant case study showing how declarative orchestration unifies schedules, events and human approval, and which three engineering risks need early attention.
tags: [framework, workflow, orchestration, kestra]
keywords: [course assistant, declarative workflow, schedule trigger, human approval, namespace isolation, workflow orchestration]
draft: false
---

The complexity of a course-assistant system comes mainly from the variety of trigger patterns and collaborating roles, not from the model call itself. A weekly report has to appear in the teaching group on Monday morning, student submissions should be graded promptly, new material must be announced to the right cohort, and generated lesson copy needs a teacher's confirmation before students receive it. Four jobs map to four rhythms: a clock, an event, an event and a human decision.

The conventional implementation spreads these jobs across four tools: cron plus a script for periodic work, a webhook service for events, a message queue for asynchronous handoff, and a ticketing system for approvals. Each piece is simple in isolation; the cost concentrates in change. Adjusting notification copy, swapping an approver, or moving the grading trigger from "submitted" to "submitted and retried more than three times" requires an engineer to edit code, redeploy, and explain why self-service is unavailable.

## Requirements and evaluation signals

Four signals indicate whether a unified orchestration platform is worth evaluating; meeting two or more usually produces clear returns.

- Scheduled batch work and event-driven work coexist. The weekly report belongs to the former; grading and new-material announcements belong to the latter. Splitting them across two systems increases development less than it increases oral tradition about where each flow runs.
- Operations and teaching staff need to adjust notification copy, approvers and trigger conditions themselves. This signal is decisive: if only engineers can read the flow definition, most of the value of declarative configuration disappears.
- The integration surface reaches three or four external systems, such as a learning management system, Slack or email, object storage and an LLM API. Hand-writing each connection means rebuilding retry, authentication and logging logic, and the marginal cost keeps rising with every new integration.
- A formal approval step exists whose state must survive across days. A teacher may take two days to review a lesson, during which the server restarts and a release ships; the pending approval must not be lost.

## Layered modeling: flows, triggers, tasks and approval

The first layer splits flows by scenario. \`content-review-flow\` handles review and publishing, \`qa-webhook-flow\` handles student questions, and \`weekly-report-flow\` generates the report. The split follows ownership of change rather than code reuse: two rhythms in one flow mean the people editing it interfere with each other.

The second layer is the trigger, one per rhythm. The report uses a Schedule trigger on cron. A student question arrives through a Webhook trigger, where an external system posts to a protected URL and starts the execution. New material in the content library is detected by a polling trigger on an interval. The three types share the same declarative shape; only the type and its parameters differ.

The third layer is the task. Branching and concurrency belong to flowable tasks: \`Switch\` routes by course type, and \`Parallel\` grades several submissions at once. Real actions go to runnable tasks, which call the LLM API for feedback, send notifications through Slack or email plugins, and write results to the database.

Approval is the fourth layer. Generated content enters a \`Pause\` task, and \`onResume\` collects a structured teacher decision such as approved, needs changes or rejected, which an \`If\` task uses to select the publish branch. An enumerated value gives downstream tasks something to evaluate; a chat reply of "looks fine" does not. It also lets an auditor see which version was approved. Where approvers must be restricted, the enterprise edition provides \`HumanTask\`, which differs from the open-source \`Pause\` in its user and permission checks.

Outside these four layers sits the namespace. Dividing by team or course isolates permissions and visibility, so a teaching assistant on one course cannot see another course's flow definitions or execution history. The layer is often overlooked, yet it determines whether the platform can be shared by several teams rather than becoming a public repository that everyone edits and nobody dares change.

## Tradeoffs against common frameworks

These frameworks target different problems, and the choice follows the center of gravity of the current requirement.

Temporal addresses state recovery and compensation for long-lived business processes. The assistant automation does contain multi-day waits, since an approval may last two days, but no compensation chain extends beyond the wait, so the semantics Temporal values most have little to act on here.

Airflow leans toward task-first batch scheduling and would handle the weekly report. Immediate events can be handled through its REST API, which triggers DAG runs, so webhook handling is not impossible; it requires an additional external service for forwarding and authentication, and the flow definitions and UI remain oriented toward engineers rather than teaching staff.

Dagster centers on asset lineage, freshness and a data catalog. The objects connected here are external systems and human approvals, not the upstream and downstream relationships of a dataset.

Prefect emphasizes the shortest path from script to production, wrapping a Python function with \`@flow\`. If tasks include Node.js rendering or Shell transcoding, language binding becomes the obstacle.

The comparison leads to one conclusion: the complexity of this automation is not the depth of any single direction but the span across four rhythms and three kinds of roles. Kestra places its design weight exactly there.

## Three implementation risks

Trigger concurrency. The webhook side may receive duplicate submissions because of retries, and a polling trigger may detect the same file again while the previous run is still active. Concurrency limits and deduplication conditions belong in the trigger layer, not in a guard inside the task.

Approval durability. The capability depends on execution state actually reaching storage: a paused execution should still be paused after a service restart and remain so until someone resumes it. This must be verified during evaluation, not discovered when a release drops every pending approval.

Plugin maintenance. Integration-as-configuration means the configuration depends on a specific plugin version's behavior. Upgrades may rename parameters, change default paging or alter error codes. A large plugin catalog is an advantage during selection and a list to track during operations.

## Evolution path

If this automation later develops cross-day, cross-system state compensation requirements, evaluate moving only the core flow to Temporal. If lineage governance of the knowledge base becomes the main requirement, attach Dagster for that part. The tools do not conflict, and there is no reason to make today's decision from a three-year assumption.

## Key points

- When schedules, events and human approval coexist, a unified declarative interface returns more than depth in any single direction.
- Split flows by ownership of change, declare triggers by rhythm, and use structured enumerations for approval results.
- Namespace isolation determines whether the platform can serve several teams.
- Concurrency control, approval durability and plugin version compatibility must be verified before adoption.
- Temporal or Dagster can be introduced later for specific needs without replacing the whole platform in advance.
`;export{e as default};