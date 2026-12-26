var e=`---
title: Window semantics and data freshness in real-time retrieval
date: 2026-09-03
category: ai-basics
summary: A passage can match a question and still be wrong; freshness is part of retrieval quality, expressed through windows, late-data handling, and persistence.
tags: [framework, rag, retrieval, pathway, freshness, windowing]
keywords: [data freshness, real-time retrieval, out-of-order data, window aggregation, consistency]
draft: false
---

A familiar retrieval failure: a user asks for this year's travel reimbursement cap, and the system cites last year's policy document with correct formatting, complete fields, and an explicit source. Recall was good and the passage is genuinely relevant, yet the answer is factually wrong. Such results often score well on an evaluation set because similarity is high and the chunk really exists in the index. The case exposes what real-time retrieval must handle: correctness has multiple layers, and current RAG evaluation usually covers only one of them.

Retrieval relevance measures whether a passage answers the question. Temporal validity measures whether the facts a passage states still hold at answer time. The two dimensions are independent: high similarity does not imply current content, and current content does not repair irrelevance. Static evaluation sets freeze the temporal dimension, so timing errors never surface. The tidier the answer format and the clearer the citation, the harder stale information is for users to detect.

## Relevance and temporal validity as separate dimensions

In a static system whose sources change weekly, expiry is slow and an update field plus a note in the answer usually suffices. Once sources change continuously, expiry becomes instantaneous: the moment a correction is published, every answer based on the superseded notice becomes invalid at once, while the old record's semantics have not degraded and it still ranks highly on similarity. The retrieval system therefore needs two layers of correctness, relevance and temporal validity. Missing either layer yields answers that are well formed yet indefensible.

For temporal validity to become measurable, answers must carry version metadata: the version identifier of the cited document, the moment that version took effect, and the propagation delay from publication to retrievability. Without those fields, staleness can only surface through complaints, and complaints are biased toward questions whose correct answers users already know.

## Time semantics under late and out-of-order data

In streaming systems, new data does not arrive in ideal order. Network jitter, upstream retries, and slow consumers all produce disorder. Pathway treats this as a default input assumption rather than an exception. Its README lists consistency as a feature and explains that the framework updates results when new or late data points arrive, thereby handling late and out-of-order points; the consistency guarantee is at-least-once in the open-source edition and exactly-once in the enterprise edition.

Disorder affects retrieval in three ways. First, arrival time differs from event time, so a system that substitutes arrival time for effective time updates answers in the wrong order. Second, the order in which a correction and the record it supersedes enter the index determines the intermediate state: if the correction arrives first the two records briefly coexist, and if the old record arrives first users see stale content during the intervening window. Third, consistency and latency trade off: making queries reflect every change immediately requires waiting for a time boundary to be confirmed, while returning quickly requires accepting bounded inconsistency.

A message announcing that this afternoon's class is cancelled, arriving ten minutes late, is a concrete instance. The "class as usual" notice published two weeks earlier may win on relevance because its wording is more formal and its fields more complete. Which notice prevails depends on how the system defines latest, and on whether it sorts by arrival time or effective time.

## Windows as defined time boundaries

Windowing and persistence are usually catalogued as operator features, but for a retrieval system they are closer to behavioural guarantees: after a restart, a delay, or a replay, results remain consistent and interpretable. Without that layer, failures are hard to localize. The service restarts, the index reloads from scratch, and answers roll back to yesterday's state; a backfill is replayed and the same questions produce answers different from last week's, with no way to tell which version is correct. The root cause is rarely a line of code; it is the absence of concrete rules for time.

A window turns the question of which period of data counts into an explicit boundary: partition by event time or effective time, let the last record in a window win, and refuse further edits once the window closes. Once the rule exists, whether a late record takes effect and which window receives it stop being individual implementation decisions. Persistence stores computation state so that window state and unfinished work survive a restart; replay feeds a historical interval back through the same rules to verify reproducibility.

## Where freshness applies and how to specify it

Scenarios that justify treating freshness as a first-class requirement share one property: the value of an answer is tied to its timeliness. Real-time monitoring with question answering, a continuously edited document hub, frequently revised policies and prices, and schedule knowledge all fit. The counterexamples are equally clear. For an employee handbook revised twice a year, windows and replay buy a ten-minute propagation delay instead of next-day propagation, a difference users cannot perceive, in exchange for significant operational complexity.

The engineering starting point is a written time budget: what must be visible within minutes, what may take an hour, what a daily update satisfies; which interruption point a restart must recover; and how long the maximum stale window may be. Without those numbers freshness cannot become an acceptance criterion. Freshness is part of retrieval quality, and expressing it as a measurable requirement on visibility delay is more effective than adding caching later, because a cache reduces response latency without changing the temporal validity of the retrieved content.

## Key points

- Retrieval relevance and temporal validity are independent dimensions; a relevant but expired passage is still erroneous context.
- Disorder is normal on streaming inputs; arrival versus effective time, the order of corrections, and the consistency-latency trade-off determine freshness.
- Windows define the range of valid data explicitly, while persistence and replay keep window state consistent across restarts and backfills.
- Freshness requirements should be measured through time budgets and a maximum stale window; without measurable targets, windows and replay deliver little value.
`;export{e as default};