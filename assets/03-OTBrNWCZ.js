var e=`---
title: Schedules, events and human approvals in one flow definition
date: 2026-09-09
category: ai-basics
summary: Scheduled triggers, external events and human approvals are modeled in one flow definition, with Pause turning approval into a durable execution node.
tags: [framework, workflow, orchestration, kestra, events, automation]
keywords: [schedule triggers, webhook triggers, polling triggers, realtime triggers, human approval]
draft: false
---

A reconciliation pipeline typically mixes three tempos. At two in the morning it starts on the clock; when a new file appears on the upstream FTP server it should start again; when the discrepancy crosses a threshold it stops and waits for a person to approve. Many teams handle each case with a separate system: cron, a homegrown webhook service, a ticketing tool, with people connecting them. The pipeline appears to work, but it is spread across three places, and any failure requires someone who remembers the complete picture.

Kestra writes all three tempos into one declarative flow. The mechanics of schedule, event and approval nodes follow.

## Schedule triggers and calendar conditions

The schedule trigger is defined plainly: it "runs a flow on a cron schedule with optional calendar conditions". A cron expression such as \`@hourly\` is sufficient, and calendar conditions layer on top — weekdays only, skipped holidays — without a conditional inside a task.

One detail requires attention. Inside the flow, \`{{ trigger.date }}\` provides the time of the current run, but that value is populated only when the Schedule trigger actually fires an execution. Manual runs used for debugging have no value for it. A flow that relies on the variable to compute an incremental window should pass a time explicitly during testing rather than assume a default.

Calendar conditions deserve separate explanation because they address a different layer than cron. Cron describes a period; calendar conditions describe which occurrences inside that period count. Keeping them on the trigger rather than inside task logic leaves the flow structure unchanged, lets the trigger layer decide whether to skip, and allows the execution history to distinguish "did not run" from "ran and did nothing".

## Three event-driven trigger types

A **webhook trigger** "runs a flow in response to an inbound HTTP request". An external system triggers execution through a protected URL, and the request body can be filtered with a \`when\` expression, for example by checking a field on \`trigger.body\` to keep unrelated requests out of the flow.

A **polling trigger** "runs a flow when new data is detected in an external system". The typical cases are a new file on FTP or a new record in a database. Because it works through periodic checks, it introduces latency whose magnitude follows the polling interval. That is the fundamental difference from a realtime trigger.

A **realtime trigger** "runs a flow with millisecond latency when an event arrives from a streaming source". It suits streaming systems such as Kafka and MQTT, where an event enters the flow as soon as it arrives.

Plugins also supply triggers for S3 file arrival, SQS and Kafka messages.

For such triggers Kestra automatically downloads the relevant file or message to internal storage and exposes the path through \`{{ trigger.uri }}\`, so no separate download task is required. What this saves is not only a few lines of code but a common class of timing errors: the race between the download step and the parsing step.

## Plugin ecosystem and integration as configuration

The README emphasizes a rich ecosystem of plugins that allow code to be written in any language, including Python, Node.js, R, Go, Shell and more. Combined with the \`type\` field mechanism described earlier — where a task type is a class name contributed by a plugin and trigger types use the same mechanism — the practical meaning becomes clear.

Onboarding a new system usually does not require a new connector implementation; it requires referencing the plugin's task or trigger type and filling in parameters. Previously each new system meant a separate project, schedule, retry layer and authentication code. Those concerns still exist; their location becomes one \`type\` line plus attributes. Retries, authentication, logging and error handling are absorbed by the plugin, which flattens the cost curve of integration and is the main practical difference from code-first frameworks.

## Pause tasks and approval modeling

Human approval is often treated as an exception outside the pipeline. Kestra turns it into a first-class node through the \`Pause\` task (\`io.kestra.plugin.core.flow.Pause\`): "Pause workflows for manual inspection before resuming". **Pause and Resume**: the flow halts for inspection and then continues.

**Dynamic Inputs**: an \`onResume\` block defines the structured inputs the approver must provide — booleans, strings, dropdown choices — rather than a sentence typed into a chat window. This matters more than it appears. If an approver may enter free text, downstream logic must parse natural language, and an audit cannot state which version of the data was approved. Booleans, enums and fixed fields make the decision machine-readable, giving the subsequent \`If\` branch something to test.

**Approval Chains**: route approval to a specific user or team instead of broadcasting it.

**Audit Logs**: record who approved or rejected what, when, and for what reason.

Persistence makes this usable. "Kestra persists execution state (including PAUSED state) in the database, so a paused execution survives server restarts and stays PAUSED until you manually resume it". An approval can remain pending for days or weeks without loss. The enterprise \`HumanTask\` adds access control on top of \`Pause\`, restricting approval rights to specified users or RBAC groups.

After approval, an \`If\` task checks the decision captured in \`onResume\`, such as whether \`approved\` is true, and routes downstream. Slack, Teams or email notifications carrying a link to the execution tell the right person an item is waiting.

## Boundaries of combining the three tempos

Separated, a schedule answers when the flow runs on a clock, webhook, polling and realtime answer what external change should trigger an immediate reaction, and \`Pause\` with \`HumanTask\` answers whether a step should wait for human confirmation.

Stacked together, the word automation acquires its Kestra meaning: not merely a cron job and not merely an event handler, but time, external events and human judgment held in one readable, versioned declaration.

Conversely, if only one tempo appears in the automation, adopting a whole platform for the sake of unification is unnecessary. The payoff of a unified interface comes from dispersion — from situations in which nobody can say where a pipeline actually runs.
`;export{e as default};