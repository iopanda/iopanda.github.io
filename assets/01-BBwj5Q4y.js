var e=`---
title: Four forms of agent memory and the basis for memory layering
date: 2026-09-03
category: ai-basics
summary: How working, episodic, semantic, and procedural memory map onto storage, and how three questions about retention, lifetime, and retrieval set memory layers.
tags: [ai-agent, memory-retrieval]
keywords: [working memory, episodic memory, semantic memory, procedural memory, memory layering]
draft: false
---

Every model call is an independent request, and the context window is cleared when the call returns. A course tutor that heard a student describe themselves as a beginner last week may still answer with dense terminology this week; a promise to provide practice questions in one turn may be absent in the next. The behavior follows from the stateless inference interface, not from model scale. For an agent to retain state across turns and sessions, the application must write the required information outside the model and process and reassemble it on later calls.

This section covers the classification framework for agent memory, the need for persistence, and a method for requirements analysis. The four memory forms supply the vocabulary, the three questions—what to record, how long to keep it, and how to retrieve it—supply the decision criteria, and the layering model incorporates retrieval cost. The result is an executable memory requirements table that also locates conversation memory, external storage, and vector retrieval in the implementation sequence.

## Four forms of memory

Cognitive science classified memory long before agent engineering borrowed the terms. The episodic/semantic distinction is usually attributed to Tulving, and the systematic classification of procedural memory comes mainly from Squire's work on nondeclarative memory. Anthropic's context engineering guide and the CoALA framework both use this vocabulary. The classification is a design vocabulary, not an anatomical description of a model. A model has no hippocampus; the categories matter because they force the designer to answer three questions: which kind of information is this, where is it stored, and how is it retrieved.

| Form | Meaning | Carrier in a computer | Course tutor example |
|---|---|---|---|
| Working memory | Information the current task is processing | Context window, reassembled every turn | This turn's question, the passage just retrieved |
| Episodic memory | Events within this session, in chronological order | Conversation history (message list) | The student just asked about CASCADE; a promise to write questions |
| Semantic memory | Facts retained across sessions | External store: SQLite, JSON, vector store | Beginner level, chapter 3 reached, preference for prose |
| Procedural memory | Skills and procedures for completing tasks | system prompt, tool definitions, code | Three-step question workflow, scoring rule, course lookup tool usage |

Procedural memory is the form most often omitted. It rarely appears as recollection: a person does not recite the steps of riding a bicycle, and a tutor does not reread its tool manual on every call. Skills remain resident in the system prompt and code. Agent memory therefore covers considerably more than a chat log.

## Model weights, context, and external storage

A language model carries two kinds of memory, and neither is suitable as durable agent memory. What training bakes into the parameters is language structure and corpus facts: slow knowledge. Updating it requires retraining or fine-tuning, with a cycle and compute cost that depend on model size and data volume and usually exceed the value of a single conversation. Fine-tuning a model because one student said they were a beginner is not a viable engineering choice.

What each call loads into the context window is fast memory. The model can read it immediately, but API calls do not share state, so the window is empty when the call ends. The continuity observed across turns comes from the application resending the message history; the model retains nothing internally. The three carriers compare as follows.

| Carrier | Read/write speed | Retention | Update cost | Controller |
|---|---|---|---|---|
| Model weights | Slow | Until the training cutoff, effectively permanent | Retraining or fine-tuning, very high | Model vendor |
| Context window | Fast | One call, cleared afterwards | Resend every turn | Application code |
| External storage | Medium | Across sessions, as long as required | Write once, read on demand | The application's own memory module |

Durable agent memory can only be implemented by the application: state worth keeping is written to a database, a file, or a vector store and read back into context when needed. This section decides what to store; later sections cover storage format, retrieval method, and search implementation.

## Three questions and the layering criterion

Every memory requirement passes three questions before implementation. The first is what to record: which information can affect later behavior, such as progress, background, preferences, promises, and consulted material. This determines whether the information justifies storage. The second is how long to keep it: within one session or across sessions. This determines the medium and cleanup policy. The third is how to retrieve it: full replay, exact lookup by ID, or semantic search. This determines whether the stored form is raw text, a structured row, or a vector.

| Question | Scope | What it decides |
|---|---|---|
| What to record | Information that affects later behavior: progress, background, preferences, promises, consulted material | Information value: whether it deserves storage |
| How long | Valid within this session, or across sessions | Storage medium and cleanup policy |
| How to retrieve | Full replay, exact lookup by ID, or semantic search | Raw text, structured row, or vector |

The answers route each requirement: session-scoped content belongs to episodic memory; cross-session facts belong to semantic memory and external storage; material retrieved by meaning goes to vector search; skills go into the system prompt and code rather than a database.

A second model layers memory by capacity and retrieval cost using sticky note, notebook, and library. The sticky note corresponds to working and episodic memory: quick to write and discard, fast, small, and volatile. The notebook corresponds to personal facts in semantic memory: durable, structured, and searched by entry. The library corresponds to reference material in semantic memory: large, unusable without retrieval, and costly to search.

| Layer | Corresponding form | Properties | Course tutor location |
|---|---|---|---|
| Sticky note | Working memory, episodic memory | Fast, small, volatile | This turn and the most recent turns |
| Notebook | Semantic memory (personal facts) | Durable, structured, searched by entry | Learner profile: level, progress, preferences |
| Library | Semantic memory (material) | Large, retrieved on demand, retrieval has a cost | Course handouts and full reference text |

The key difference among the layers is retrieval cost. Sticky-note content is expanded in full every turn, cheap but limited; notebook entries are fetched by student ID and are cheap and sufficient; library content must be searched before use, and the search itself consumes tokens and time. Memory layering is therefore the allocation of information by retrieval cost. Procedural memory sits outside these layers: it is always resident in code and the system prompt and needs no retrieval.

## A requirements table and a checking script

Applying the three questions to the course tutor produces a requirements table that doubles as an implementation roadmap.

| Requirement | What to record | How long | How to retrieve | Form and implementation |
|---|---|---|---|---|
| Follow the current session topic | Verbatim exchanges | Session | Full replay | Episodic memory, section 02 |
| Know the student's background | Facts such as "beginner" | Cross-session | Exact lookup by student ID | Semantic memory, section 03 |
| Track tutoring progress | Chapter reached | Cross-session | Exact lookup by student ID | Semantic memory, section 03 |
| Quote course material | Handout passages | Long-term, large | Semantic top-k | Vector retrieval, sections 04–05 |
| Write and grade questions | Procedures and rules | Always resident | No retrieval required | Procedural memory, system prompt and code |

A three-step test decides whether a requirement needs memory at all. A task answered once without dependence on earlier turns needs none. Several interdependent turns need at least sticky-note level. Tracking a student across sessions needs notebook level. Answering from a large corpus needs library level. Requirements also change: when a student moves from beginner to advanced material, the "beginner" value must be updated. The trigger for an update, the overwrite rule, and the deletion method are part of the memory design and are covered in later sections.

The script below checks whether each requirement answers all three questions and suggests a layer from the retention period.

\`\`\`python
def layer_of(duration):
    """Layer by retention period: session = sticky note, cross-session = notebook."""
    if duration == "session":
        return "便签级（情景记忆，02 章）"
    return "笔记本级（语义记忆，03 章）"

def check_three_questions(item):
    """Return display names of missing fields; an empty list means complete."""
    fields = {"what": "记什么", "duration": "存多久", "how": "怎么取"}
    return [fields[key] for key in fields if not item.get(key)]

needs = [
    {"name": "学员零基础背景", "what": "学习起点", "duration": "cross_session", "how": "按学员 ID 查询"},
    {"name": "本会话问答原文", "what": "对话内容", "duration": "session", "how": "全量回填"},
    {"name": "推荐过的资料", "what": "资料编号", "duration": "", "how": ""},
]

for item in needs:
    missing = check_three_questions(item)
    if missing:
        print("%s missing: %s" % (item["name"], "、".join(missing)))
    else:
        print("%s complete; suggested layer: %s" % (item["name"], layer_of(item["duration"])))
\`\`\`

The script reports that "推荐过的资料" lacks a retention period and a retrieval method; those two fields must be supplied before the medium and implementation can be decided. A requirements table is not code, but it is the input to the later implementation.

## When memory is unnecessary

Three classes of task do not need external memory. A one-off question, such as looking up a function signature, ends when answered. External state is authoritative: timetable information should be queried from its source system, because caching it as memory creates stale copies. Pure recency, such as what the previous sentence said, is maintained by the context window; storing it separately only adds stale data.

More memory does not automatically improve behavior. Every replayed turn consumes input tokens, and a nearly full window dilutes attention. Library content in particular requires on-demand retrieval and should not be loaded in bulk. Classification must also go beyond labels: writing "episodic memory" does not solve a design problem. A design is actionable only when the three questions have answers, the carrier is chosen, and the read timing is fixed.

Procedural memory should not be forced into a database either. Skills and rules belong in code and the system prompt; storing them in a semantic store and retrieving them adds latency and can introduce retrieval noise.

## Key points

- Working, episodic, semantic, and procedural memory describe categories, carriers, and retrieval methods; they do not describe the model's internal structure.
- Model weights are slow knowledge, and context is a single-call fast memory; durable state must be written outside the model.
- The three questions determine information value, storage medium, and stored format, and route requirements to later sections.
- Layering follows retrieval cost: sticky note, notebook, and library in ascending order; procedural memory is always resident.
- One-off tasks, live external state, and recency information do not need memory storage, which carries token and attention costs.
`;export{e as default};