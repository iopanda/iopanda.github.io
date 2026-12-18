var e=`---
title: Flows, tasks and triggers in declarative workflows
date: 2026-09-09
category: ai-basics
summary: A flow is a container with a revision chain, tasks split into flowable and runnable roles, and triggers share one set of rules across every type.
tags: [framework, workflow, orchestration, kestra, declarative]
keywords: [declarative workflows, flowable tasks, runnable tasks, triggers, concurrency control]
draft: false
---

Reading an existing automation pipeline depends on how visible its structure is. A few dozen lines of YAML show, from top to bottom, which steps run in parallel, which waits for an external file and where a failure branch leads; a Python file full of decorators and function calls can only be understood by running it and inferring the shape.

Kestra takes the first path. Its distinctiveness is not that it also offers flow, task and trigger as concepts, which most orchestration tools do. It is that the three live inside one YAML document that the code editor, the no-code editor and the AI Copilot can all edit while staying in sync. A flow is a configuration that can be read, versioned and handed to someone who does not write code.

## A flow as container and revision chain

The official definition is plain: "a flow is a container for tasks and their orchestration logic". It answers three questions: what tasks run, when they run, and how they interact — sequentially, in parallel or conditionally.

Structurally every flow requires \`id\`, \`namespace\` and \`tasks\`. The id identifies the flow, the namespace groups it logically, and the task list holds the steps. A second layer is optional: inputs, outputs, variables, triggers, labels, error handling, retries, SLA and concurrency limits. Those optionals deserve attention because they determine where the operational semantics live — not scattered across external configuration and verbal agreements, but inside the same definition.

The required fields only make a flow identifiable and runnable. The optional ones keep it viable in production: retry policy, SLA, concurrency ceilings and error branches are the concerns that start to matter months after launch. Because they sit inside the definition, copying an environment does not quietly drop half of them.

Versioning is easy to overlook. "Every change to a flow creates a new revision." Draft revisions are not executed: when the latest revision of a flow is a draft, any execution — manual, scheduled or event-triggered — uses the last published revision instead. The flow therefore carries Git-like traceability on its own, with no additional version control system required.

## Task fields and two responsibilities

A task's core attributes are \`id\` and \`type\`. The id is unique within the flow, and the type is a fully qualified Java class name.

Tasks fall into two broad categories. Flowable tasks perform no heavy computation and only control orchestration: \`Parallel\` forks execution, \`Switch\` branches on a condition, and \`Loop\` iterates. As the documentation states, "these tasks do not perform heavy computation. Instead, they control orchestration behavior". Runnable tasks perform the actual work — running a Python script, issuing an HTTP request, posting a Slack notification. The documentation describes them as follows: "unlike Flowable tasks, Runnable tasks perform the actual work — such as file system operations, API calls, or database queries".

The distinction looks academic, but it shapes the debugging path. When a flow stalls, the first question is whether the orchestration layer or the execution layer is at fault: a parallel branch that never converges points to the former, a script that times out to the latter. The two have different log shapes, timeout semantics and retry behavior.

Using a full class name for \`type\` is itself the plugin mechanism. Each plugin contributes a set of task types — Python, HTTP, Slack and others — and a flow references them by name. Onboarding a new system therefore usually does not involve writing adapter code inside the framework; it involves a different \`type\` plus parameters, with retries, authentication, logging and error handling supplied by the plugin.

## Four rules shared by every trigger

Trigger types keep growing, while the rules around them stay unified.

**Concurrency.** By default each trigger allows only one active execution at a time; subsequent triggers do not start a new execution until it finishes, unless \`allowConcurrent: true\` is declared. The default is conservative and matches most batch intuition: two instances of the same flow writing to the same table simultaneously is rarely the intended outcome.

**Conditional filtering.** Every trigger supports a \`when\` property, a Pebble expression evaluated at trigger time; when it is false, nothing fires. For webhooks the common pattern is checking a field on \`trigger.body\`, keeping unrelated requests outside the flow.

**Source identification.** When one flow carries several triggers, \`{{ trigger._context.type }}\` and \`{{ trigger._context.id }}\` show which trigger initiated a given execution. That answers a practical question: the same flow may be started both by a schedule and by an external push, and the first question during an incident is usually who triggered this run.

**Failure handling.** A trigger failure produces no execution by default, preventing an upstream disturbance from generating a flood of empty runs. Setting \`failOnTriggerError: true\` produces one failed execution with full logs. The difference between the default and the explicit flag is a choice between suppressing noise and avoiding silent omissions.

Because these rules apply across types, new trigger types do not change the operational model.

## One definition serving two kinds of reader

The definition is always the same YAML, and the YAML editor, the no-code editor and the AI Copilot edit the same object and stay in sync.

A natural division of labor follows. Engineers write and review YAML, which preserves rigor. Business users adjust the schedule or parameters in the no-code view without needing to understand the underlying implementation. Neither side overwrites the other's definition. The contrast with code-first frameworks is sharp: in Prefect's decorator style, flow structure lives in the syntax of code, so only someone reading the code can see the complete shape; in Kestra, the structure is data.

Readability also gives review meaning: structure, not individual functions, becomes the object of review — exhaustive branches, narrowed concurrency, ownership after failure.

A useful though informal test is to hand the YAML to a colleague who does not write code and ask how many steps it contains, which run in parallel and where it waits for human input. If those questions can be answered, the abstraction holds.
`;export{e as default};