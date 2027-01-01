var e=`---
title: Live knowledge streams for a course assistant: boundaries of Pathway
date: 2026-09-03
category: ai-basics
summary: A course assistant case showing when a knowledge update stream becomes the system backbone and which conditions justify a live data framework.
tags: [framework, rag, retrieval, pathway, architecture]
keywords: [course assistant, live knowledge stream, incremental update, retrieval architecture, data freshness]
draft: false
---

A course assistant answers questions about assignment deadlines, lab environment changes and the scope of the midterm. Each of these answers is revised at least once per term, and the revisions accumulate in the registrar's system, course announcements and a shared document. No single source states their current values together. After course material is chunked and written to a vector store, retrieval can usually return a semantically matching passage, but that passage may already be obsolete. The root problem is not recall; it is data freshness and consistency across sources.

Pathway provides a streaming foundation for live data and is usually associated with high-rate log or event streams. A course knowledge stream has far lower volume than a log, yet each record may be quoted directly in an answer. Whether such a scenario justifies a live framework therefore cannot be settled by the keyword alone. The decision depends on update frequency, acceptable delay, cross-source consistency requirements and failure recovery. This case explains the conditions under which a live knowledge stream becomes the backbone of the system, and what that choice costs.

## Static knowledge base versus live knowledge stream

In most respects a course assistant is not a typical Pathway scenario. Lecture notes do not change every minute, and the system does not carry continuous high-throughput writes. Judged only by the phrase "course material", a static knowledge base is a reasonable conclusion. The character of the system changes once lecture notes, FAQ entries, rules, assignment specifications, teaching announcements and calendar changes are treated as one knowledge stream, with the requirement that any update becomes visible in retrieval quickly.

Five conditions tend to trigger this shift: announcements change frequently; FAQ entries and rules keep being revised; external sources such as cloud drives, Notion, SharePoint or a database stay in sync; query results must reflect the newest content; and knowledge-update state must survive a restart. When three or more of these hold, rebuilding the index by hand starts to strain, because each source changes on its own schedule and manual reconciliation cannot maintain consistency reliably.

A calendar change illustrates the coupling. Moving one class session affects the timetable, assignment deadlines, lab bookings and office hours. If those live in four documents with separate update paths, one will be missed. The missed document is also likely to match a query such as whether class meets next week, so it will still be retrieved.

## Consolidating sources into one data pipeline

A natural design routes the lecture-update stream, the FAQ-update stream, the rules-update stream, the assignment-specification stream and the teaching-announcement stream into one live data pipeline, with Pathway serving the real-time index and the query service. The value of this structure is not that stream processing appears somewhere in it. Cross-source consistency moves into the pipeline. When the syllabus changes a deadline, the old date in the lecture notes, the old wording in the FAQ and the tentative note in the announcement should all turn invalid. Invalidation and recomputation propagate through one computation graph on one schedule instead of following three independent team calendars.

A pipeline also provides replay. If an announcement is edited incorrectly and later retracted, the system can replay that segment of the stream, inspect the answer produced at that moment, and trace it to a specific version.

## Update semantics: supersession, retraction and expiry

An announcement can become invalid in three ways: its content is edited, it is retracted, or it expires. An edit should supersede the old answer. A retraction should remove the old answer entirely rather than leave a new version behind. Expiry should take effect automatically once the time condition is met. In a static system all three cases depend on a manual index rebuild. Once a pipeline is in place, each case needs its own handling on the same path, or the system reaches the worst state in which retracted content is still being answered.

## Differences from a log pipeline

Real-time logs and course knowledge streams differ sharply in load characteristics. Logs arrive in enormous volume, each record is worth little, and the aggregate is what matters. A course knowledge stream has low volume and high per-record value, and any record may be quoted directly. This difference changes the optimization target. A log system can tolerate some dropped records and some delay; course material cannot. Missing one announcement can make students submit against the old rule. Correctness and freshness therefore outrank throughput, and replay and recovery requirements are stricter.

The scenario consequently tests something other than peak performance. It tests whether the framework handles update semantics correctly at low volume, where bugs in batch commits and window boundaries are rarely exercised.

## Selection criteria

The judgement can be reduced to a checkable list: enumerate the assistant's update sources, update frequency, acceptable delay and failure recovery requirements, then state one conclusion. Is the system still a static knowledge base, or has it become a live knowledge system? If the material is static, updates are rare, and the team's attention is on chunking, metadata and query-engine design, LlamaIndex or Haystack usually fits better, because they concentrate complexity in object organization and retrieval pipelines. Choosing Pathway in that situation pays for an update frequency that does not exist and adds the operational burden of a streaming runtime.

If the course rewrites rules weekly, posts several announcements a day and keeps external documents in sync, making the knowledge update stream the backbone is reasonable. The central design question then shifts from the retriever to the steps an announcement passes through from publication to effect, and to the point in that path most likely to fail. A course that posts three announcements per semester does not need a live data framework. A course that rewrites its rules every week probably does.
`;export{e as default};