var e=`---
title: Compressing conversation memory: sliding windows, rolling summaries, and key facts
date: 2026-09-03
category: ai-basics
summary: Full history replay incurs token, overflow, and attention costs; a rolling summary, recent turns, and a key-fact channel keep long conversations within the window budget.
tags: [ai-agent, memory-retrieval]
keywords: [conversation memory, sliding window, rolling summary, key-fact extraction, context compression]
draft: false
---

Conversation memory preserves continuity within a session. Because the model is stateless, the application rebuilds the history and sends it with every call. The simplest implementation stores the complete message list and replays it in full. That approach is faithful and easy to implement, but input tokens, overflow risk, and attention dilution all grow with the number of turns. This section examines the cost of full history, compares sliding windows, rolling summaries, and key-fact extraction, and implements a conversation memory object composed of a rolling summary, the most recent N turns, and a fact channel.

## Replaying history as conversation memory

Conversation memory is the application-side mechanism that keeps messages available within a session. On each call, the application inserts the stored list into the \`messages\` array. The model can refer to turn 1 at turn 10 because turn 1 is still present in the request; no state persists inside the model.

\`\`\`python
# 最朴素的会话记忆：每轮追加，下次调用全量重发
messages = [
    {"role": "system", "content": "回答课程问题，仅依据课程资料。"},
    {"role": "user", "content": "主键和外键有什么区别？"},
    {"role": "assistant", "content": "主键唯一标识本表记录；外键引用他表主键。"},
]
\`\`\`

Each exchange adds two messages. A course tutor also carries tool results and retrieved passages, and a single message may contain hundreds of tokens. Input size therefore grows linearly. A conversation memory object has to decide which history range the model sees within the window budget, which is the reason compaction exists.

## The cost of full history and when to compact

Full replay preserves every detail, but three costs worsen as the dialogue grows.

| Cost | Mechanism | Consequence |
|---|---|---|
| Token cost | History accumulates linearly and is billed as input on every turn | Longer conversations cost more |
| Overflow risk | Input plus output approaches the window limit | A context-length error such as OpenAI API's \`context_length_exceeded\`, or silent truncation that usually drops the oldest content |
| Attention dilution | Longer input makes the model less reliable at following early content | An agreement from turn 2 is hard to honor by turn 30 |

The trade-off is between full history and summarized history: full history is faithful and replayable but expensive; summarized history saves tokens and latency at the cost of detail. Production systems usually grade by information age: the most recent turns stay verbatim to support follow-up questions and references to earlier points, while older turns retain only meaning—facts, conclusions, and promises. Meeting minutes work the same way: the goal is not a transcript, but decisions and action items.

Compaction can be triggered by two signals: the turn count exceeds a threshold (for example, 20 turns), or token usage reaches 70–80 percent of the window budget. Both are heuristics that depend on the model window, message size, and latency requirements. The demonstration below triggers on turn count so that results are reproducible.

## Three compression techniques

### Sliding window

A sliding window keeps the most recent N turns verbatim and discards earlier messages. The implementation is a slice over the message list, and the cost is hard forgetting: removed content never appears in later requests. A student who stated their beginner status in turn 2 has no such statement when asking in turn 20. A sliding window suits short sessions with little dependence on early content; it does not suit tutoring that tracks a student's background over time.

### Rolling summary

A rolling summary hands the discarded turns to a summarizer, which produces minutes with a prompt such as "summarize this conversation in three sentences, preserving facts, conclusions, and promises". The minutes are placed immediately after the system message to take advantage of the start of the input, and more content is appended on each compaction. When the minutes grow beyond their quota, they are summarized again, producing a summary of the summary.

The technique retains early meaning, but every compaction requires a model call, adding token cost and latency. Summaries can also distort: condensation drops details and may preserve only the tutor's conclusions while omitting the student's own statement of being a beginner.

### Key-fact extraction

Key-fact extraction does not compress dialogue text. It extracts structured entries such as student level, preferences, progress, and pending promises. Each fact is stored independently, and a new value for the same key overwrites the old one: when the student later says they have studied SQL, the original beginner value is replaced. Extraction can use rules such as keyword matching or a model call that returns JSON. Later sections extend this channel into a learner profile.

Summaries and facts serve different purposes. A summary provides a reviewable gist of the conversation; facts provide an updatable, queryable basis for decisions. In the memory object they are independent channels.

| Technique | Retains | Loses | Cost | Applicable to |
|---|---|---|---|---|
| Sliding window | The most recent N turns verbatim | Everything older | Lowest | Short sessions with little early dependence |
| Rolling summary | Early meaning as a paragraph | Exact wording, possibly distorted | One model call per compaction | Medium and long sessions that need meaning |
| Key-fact extraction | Structured fact entries | Non-factual process content | Extraction call and schema maintenance | Tracking background and promises |

Production systems usually combine the three: a rolling summary retains early meaning, the most recent N turns retain local detail, and the fact channel retains decision-relevant values.

## Implementing the conversation memory object

On each turn the object performs four operations: write, check, compact, and assemble. A write appends a message; the check compares turn count or token usage with the limit; when compaction is triggered, the oldest turns go to the summarizer and only the most recent N turns remain verbatim; assembly emits key facts, the rolling summary, and the recent turns. MemGPT's hierarchical memory formalizes a similar paging idea: the full transcript plays the role of external storage, the rolling summary is the swapped-out page, and recent turns form the resident working set.

\`\`\`text
write: add() each turn (student question / assistant answer / tool result)
  ↓
check: turn count over limit, or tokens over budget?
  ├─ no  → keep as is
  └─ yes → compact: oldest turns → summarizer → rolling summary; keep only the last N turns verbatim
  ↓
assemble: render() outputs [key facts + rolling summary + last N turns]
\`\`\`

The abstraction differs from context-window management. Window management concerns budget allocation, sliding position, and information placement. The conversation memory object packages minutes plus recent turns as a reusable component and adds a fact channel.

The code implements three modes: full history, sliding window, and summary plus the most recent N turns. The demonstration approximates a summarizer with assistant conclusions and extracts facts with keyword rules.

\`\`\`python
# conv_memory.py —— conversation memory: full / window / summary+last-N turns (Python 3, stdlib only)
def count_tokens(text):
    """Rough token estimate: about one token per Chinese character, one per four other characters."""
    cn = sum(1 for ch in text if "\\u4e00" <= ch <= "\\u9fff")
    return cn + (len(text) - cn + 3) // 4

class ConversationMemory:
    """Three modes share one interface; the summary mode approximates a summarizer with assistant conclusions."""
    def __init__(self, mode, keep_rounds, limit):
        self.mode = mode                # full / window / summary
        self.keep_rounds = keep_rounds  # verbatim turns kept (two messages each)
        self.limit = limit              # context budget in tokens, used for reporting only
        self.history = []               # verbatim messages
        self.summary = ""               # rolling summary, truncated to mimic summarising the summary
        self.facts = {}                 # key facts, overwritten by name
        self.compact_count = 0          # compactions (summary mode only)

    def add(self, role, content):
        """Append one message; full keeps all, window drops old turns, summary folds them into minutes."""
        self.history.append({"role": role, "content": content})
        if self.mode == "summary":
            self.extract_facts(content)
        if len(self.history) > self.keep_rounds * 2:
            if self.mode == "window":
                del self.history[:2]
            elif self.mode == "summary":
                self.compact()

    def used(self):
        return count_tokens(self.render())

    def render(self):
        """Assemble the context: key facts → rolling summary → last N turns verbatim."""
        parts = []
        if self.facts:
            parts.append("[关键事实] " + "；".join("%s=%s" % (k, v) for k, v in self.facts.items()))
        if self.summary:
            parts.append("[滚动摘要] " + self.summary)
        parts += ["[%s] %s" % (m["role"], m["content"]) for m in self.history]
        return "\\n".join(parts)

    def compact(self):
        """Fold the oldest assistant conclusion into the summary and drop the user text (a demo blind spot)."""
        old, self.history = self.history[:2], self.history[2:]
        notes = [m["content"] for m in old if m["role"] == "assistant"]
        if notes:
            self.summary = (self.summary + "；" if self.summary else "") + notes[0]
        if count_tokens(self.summary) > 150:
            self.summary = self.summary[-150:]
        self.compact_count += 1

    def extract_facts(self, content):
        """Key-fact extraction, demo version: a keyword hit writes, a later hit overwrites."""
        rules = {"学员水平": "零基础", "待办": "出三道题"}
        for key, value in rules.items():
            if value in content:
                self.facts[key] = value

def build_events():
    """Build a 25-turn tutoring conversation: turns 1 and 2 seed two key facts, then questions repeat."""
    topics = [
        ("主键和外键有什么区别？", "结论：主键唯一标识本表记录，不能为空且全表唯一；外键引用他表主键，保证引用完整性。"),
        ("外键列可以空着吗？", "结论：可以，前提是列允许 NULL，代表该行还没有关联到任何父记录。"),
        ("ON DELETE 有几种行为？", "结论：CASCADE 级联删除子行，SET NULL 把外键置空，RESTRICT 拒绝删除。"),
        ("索引会拖慢写入吗？", "结论：会，每次 INSERT 或 UPDATE 都要同步维护索引，写入因此变慢。"),
        ("事务的 ACID 是什么？", "结论：原子性、一致性、隔离性、持久性，隔离性处理并发下的脏读问题。"),
    ]
    events = [
        ("user", "我是零基础，从来没碰过数据库，想入门。"),
        ("assistant", "结论：收到，按入门学员安排，从最基础的概念讲起。"),
        ("user", "明天要交作业，帮我出三道题吧。"),
        ("assistant", "结论：已按模板出 3 道题，覆盖主外键与级联，答案回指课程资料。"),
    ]
    for i in range(23):
        question, answer = topics[i % len(topics)]
        events.append(("user", "再问一个：%s" % question))
        events.append(("assistant", answer))
    return events

def recall_of(mem, keyword):
    return keyword in mem.render()

def run(mode, events, limit, keep_rounds):
    mem = ConversationMemory(mode=mode, keep_rounds=keep_rounds, limit=limit)
    for role, content in events:
        mem.add(role, content)
    over = "OVER" if mem.used() > limit else "ok"
    print("%-8s | used %4d/%d %s | compacted %2d | 零基础:%s | 三道题:%s" % (
        mode, mem.used(), limit, over, mem.compact_count,
        recall_of(mem, "零基础"), recall_of(mem, "三道题")))

def main():
    limit = 900
    events = build_events()
    print("course tutor, 25-turn conversation · context budget = %d tokens" % limit)
    print("--- same conversation, three conversation memory configurations ---")
    run("full", events, limit, keep_rounds=4)
    run("window", events, limit, keep_rounds=4)
    run("summary", events, limit, keep_rounds=4)

if __name__ == "__main__":
    main()
\`\`\`

The result with a 900-token budget and the most recent 4 turns retained is:

\`\`\`text
course tutor, 25-turn conversation · context budget = 900 tokens
--- same conversation, three conversation memory configurations ---
full     | used 1161/900 OVER | compacted  0 | 零基础:True | 三道题:True
window   | used  190/900 ok | compacted  0 | 零基础:False | 三道题:False
summary  | used  350/900 ok | compacted 21 | 零基础:True | 三道题:True
\`\`\`

Full history keeps every message and both early facts, but its input exceeds the budget. The sliding window uses the least and compacts zero times, yet it moves both early facts out of the window. Summary plus recent turns stays within budget and retains the beginner status and the pending questions through the fact channel. If the \`self.extract_facts(content)\` line is commented out, the summary mode loses "零基础": the minutes condense only assistant conclusions and are truncated, while the fact channel preserves decision-relevant values verbatim. Changing \`keep_rounds\` from 4 to 10 changes both usage and recall in the two compacting modes.

## Boundaries and troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The student's level is forgotten after compaction | Minutes condense only assistant conclusions and omit user statements | Extract facts on a separate channel and process user messages as well as assistant messages |
| Compaction fires every turn | Threshold too low, or one oversized message | Trigger on tokens and turns together; truncate oversized messages at the source |
| Minutes grow longer and less useful | The summary inflates and its middle is diluted | Place minutes after the system message; summarize the minutes at quota |
| Compaction costs and latency are high | Every compaction is a model call | Loosen thresholds, compact asynchronously, fall back to rule-based extraction |

Conversation memory covers only the current session. When the session ends, the history is cleared or archived, and "still remembers after restart" is the responsibility of external storage. Losing detail during compaction is a design trade-off: before choosing a compression level, the designer must decide which details are mandatory and protect them through the fact channel. Compaction should also leave an audit record so that the model does not silently lose key state.

## Key points

- Conversation memory relies on the application replaying the message list on every call; the model itself retains no state.
- The token cost, overflow risk, and attention dilution of full history grow with the number of turns, so retention should be graded by information age.
- Sliding windows are simple but forget hard; rolling summaries retain early meaning but can distort; key-fact extraction preserves updatable decision entries.
- A combined design of recent turns, a rolling summary, and a fact channel keeps key information within budget.
- Compression quality is accepted by whether usage stays under budget and key facts remain recallable; compaction actions need an audit trail.
`;export{e as default};