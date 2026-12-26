var e=`---
title: "Data platform workflows: sensors, partitions, and backfills"
date: 2026-09-09
category: ai-basics
summary: How Dagster's sensors, partitions, and backfills work together for event-driven triggering, incremental processing, and historical repair.
tags: [framework, workflow, orchestration, dagster, sensors, partitions]
keywords: [sensors, partitions, backfills, incremental processing, data platform, event triggering]
draft: false
---

Incremental tasks on a data platform typically depend on external events: a daily file lands in object storage in the early morning while the pipeline starts at a fixed time. When the event is late, the run may read the previous batch and produce a plausible-looking report, and the anomaly is discovered only when the result is questioned. Asset declarations answer what the data is; engineering still has to answer when it should be rebuilt and at what granularity it is tracked and recomputed. Dagster maps these questions to sensors, partitions, and backfills.

The three mechanisms cover different parts of one workflow: triggering, granularity, and historical repair.

## Sensor evaluation and deduplication

Dagster defines a sensor as a mechanism that checks for events at regular intervals and either performs an action or provides an explanation for why the action was skipped. It inspects at a fixed interval, acts when the condition holds, and otherwise records why it did not.

The implementation is an evaluation function decorated with \`@sensor\`: it returns a \`RunRequest\` to launch a run when the condition holds, or a \`SkipReason\` that is written to the log when it does not. What it can watch includes a run completing in Dagster, a job materialising a specific asset, a file appearing in an S3 bucket, and an external system becoming unavailable.

Polling creates two problems: duplicates and scan cost. Duplicates are addressed by \`run_key\`, with the documented guarantee that Dagster will skip processing requests with previously used run keys, ensuring that duplicate runs won't be created. Scan cost is addressed by a cursor: for a stream such as files arriving in a bucket, the sensor records the last processed position and continues from there instead of listing the entire bucket on every pass.

## Schedules and events

A schedule fires at a fixed cadence, closer to the mental model users bring from Airflow; a sensor polls and fires when a condition holds. Assets updated daily are well served by a schedule and need not be converted to event-driven operation. External file arrival and upstream materialisation cannot be timed reliably, so a sensor is the better fit.

A more specific mechanism is the asset sensor. It can read the partition key carried by an upstream materialisation event and construct a \`RunRequest\` for the matching downstream partition. When the upstream recomputes one day, the downstream recomputes that same day rather than the whole table.

## Partition strategies and incremental processing

The documentation summarises the value of partitioning as a powerful technique for managing large datasets, improving pipeline performance, and enabling incremental processing. Dagster supports several strategies: time-based \`DailyPartitionsDefinition\`, where each partition covers a day; static categories such as regions \`us\`, \`eu\`, and \`jp\`; two-dimensional partitions combining date and region; dynamic partitions whose categories are determined at runtime and can be created by a sensor; and custom calendars for rules such as trading days.

Every strategy answers the same question: which slice does this run cover. Each partition can be materialised independently, and downstream assets depend on the matching upstream partition, which is how incremental processing works: only the changed partition is computed, not the whole table.

A scale limit is explicit: the number of partitions per asset should be limited to 100,000 or fewer, because larger counts slow down UI loading. Partition dimensions are fixed during modelling, and incremental computation, backfills, and investigation all follow them, so changes are expensive. Partition keys should therefore be decided during modelling.

## Backfill triggers and execution

A backfill materialises partitions that are missing or need recomputation after a logic change. It is typically triggered when historical data predates the asset, leaving early dashboards empty, or when changed computation makes historical partitions stale.

By default a backfill launches one run per partition, so N partitions produce N runs. With Python logic this is convenient for retrying failures; with external engines that provide their own parallelism, such as Spark and Snowflake, hundreds of small runs incur substantial startup and submission overhead. Setting \`backfill_policy\` to a single-run backfill processes the entire partition range in one run, and Dagster still records after completion that all partitions have been filled. The two strategies can be approximated as:

$$
C_{\\mathrm{multi}} = N\\,(c_{\\mathrm{startup}} + c_{\\mathrm{compute}}), \\qquad C_{\\mathrm{single}} = c_{\\mathrm{startup}} + N\\,c_{\\mathrm{compute}}
$$

Single-run backfills have a scope condition: they work only when launched from the asset graph or asset page, or when the assets belong to an asset job that shares the same backfill policy. Their cost is that a failure requires retrying the whole range rather than individual partitions. The choice follows the execution engine: Python logic favours the default per-partition runs, and batch SQL pushed to a large engine favours single-run.

## Responsibilities of the three mechanisms

| Mechanism | The question it answers |
|---|---|
| sensor | When should this asset be rebuilt |
| partition | At what granularity is the asset tracked and recomputed |
| backfill | After historical gaps or logic changes, how are they filled |

Considered alone, each mechanism is an API. Combined, they form a data platform workflow: reacting to events instead of guessing at times, computing increments instead of whole tables, and repairing history through formal semantics instead of an ad hoc script.

Exercise: sort assets into those triggered by a schedule and those triggered by a sensor; decide whether daily, category-based, or two-dimensional partitioning fits; identify cases that require a backfill and whether single-run is appropriate. Then judge whether incremental and historical logic is scattered across scripts or expressed through partitions and backfills.

## Key points

- Sensors evaluate events at fixed intervals, launch runs with \`RunRequest\`, explain skips with \`SkipReason\`, and use \`run_key\` and cursors for deduplication and scan cost.
- Schedules and sensors coexist: fixed-cadence work uses schedules, while external events and upstream materialisation use sensors.
- Partitions determine incremental granularity and support time, static category, two-dimensional, dynamic, and custom-calendar strategies, with a limit on total partitions.
- Backfills handle historical data and logic changes; per-partition versus single-run depends on the engine and retry requirements.
- Sensors, partitions, and backfills together provide formal semantics for event response, incremental computation, and historical repair.
`;export{e as default};