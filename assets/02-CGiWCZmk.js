var e=`---
title: Context window budgeting and compression strategies
date: 2026-09-03
category: ai-basics
summary: The context window bounds the tokens visible in one inference call; quota allocation, sliding windows, front-loading, and rolling summaries preserve critical facts as the context grows.
tags: [ai-agent, prompt-engineering]
keywords: [context window, token budget, sliding window, rolling summary, truncation audit]
draft: false
---

By the fourteenth turn, an assistant may recommend an introductory textbook even though the student stated in turn two that they were starting from zero. The model has not forgotten; those turns have been moved out of the context window. The context window is the token limit visible in one call, and content outside it is equivalent to nonexistent.

## Definition and two limits

A token is the smallest unit of text the model processes; for common tokenizers, English runs at roughly four characters per token, while Chinese is often one to two tokens per character. A "128K window" holds about 128,000 input tokens, exact counts depending on the tokenizer and message framing.

The window imposes two independent limits. The hard limit is that input plus output may not exceed capacity; exceeding it either makes the API return an error or makes the framework truncate silently. The soft limit is dilution: the longer the context, the weaker the model's attention to the middle, so a constraint placed there is more likely to lose its effect. Quotas and overflow handling address the first; content arrangement and compression address the second.

The window is not memory: the context is rebuilt on every call and gone when the request ends, and multi-turn memory comes from placing the history back into the window.

## Sources of context growth in agents

A chat bot adds one question and one answer per turn and grows slowly; an agent also stacks the system prompt, the full history, tool results, and retrieved chunks every turn, so the window fills sooner.

| Source | Typical size | Why it is large |
|---|---|---|
| System prompt | 0.5K–2K tokens | Always present, every turn |
| Conversation history | 1K–3K per turn | Grows linearly, never cleared by default |
| Tool results and retrieval | 2K–30K per call | Whole pages returned, logs untrimmed, several chunks at once |

With a 128K window, reserve 8K for output, set the system prompt at 1K, and allow about 2K of conversation plus 8K of tool output per turn, roughly 11K per turn; the input approaches the limit after about eleven turns, and a single 30K tool result brings it there in two or three. Once full, either the API returns \`context_length_exceeded\` or the framework silently truncates the oldest content; the model, unaware, forgets earlier agreements, cites removed retrieval, and contradicts itself.

## Quota allocation and compression strategies

Treat the window as a budget allocated block by block before each call, reserving ten to twenty percent for output and slack; output and input share the same window, so a miscalculated budget still overflows. For a 128K window with input capped at 100K:

| Block | Quota | Content | Handling on overrun |
|---|---|---|---|
| System prompt | ≤ 5K | Role, task, constraints, format | Tighten wording; no overrun |
| Current input | ≤ 10K | This turn's question and attachments | Narrow the question or trim input |
| Tool results | ≤ 40K | Retrieval and tool returns for this turn | Keep only the matching passages |
| History | ≤ 35K | Summary plus recent raw turns | Compress older turns |
| Output slack | ≥ 28K | The model's answer | Move threshold earlier |

Three techniques do the saving.

A sliding window keeps only the most recent N turns, six for example, discards earlier messages, and always retains the system prompt. It takes a few lines and costs complete loss of early information.

Front-loading exploits position effects: models follow the beginning (primacy) and the end (recency) more reliably, while the middle is diluted most easily. Place the most important constraints at the start of the system prompt, restate this turn's task in the newest message to occupy the end, and keep facts that must remain present — student level and course scope — at the top or repeat them near the turn that needs them.

A rolling summary compresses earlier turns into a paragraph placed after the system prompt to benefit from primacy; each turn carries the summary plus the most recent raw turns. When the summary reaches its quota, a summary of the summary is generated.

| Strategy | Problem it solves | Cost |
|---|---|---|
| Budget table | Uncontrolled structure and silent overflow | Quotas require maintenance |
| Sliding window | Linear growth of history | Early information is lost completely |
| Front-loading | Important content diluted | Restating costs tokens |
| Rolling summary | Loss of early semantics | Summary distortion and compression overhead |

In practice these combine: the budget table defines the structure, utilisation above seventy percent triggers compression, the oldest raw turns slide into the summary, and the summary is placed at the beginning.

## Simulating compression

The following script shrinks these mechanisms into a 290-token window; a few turns reproduce the cycle of rising occupancy, overflow, compression, and renewed growth.

\`\`\`python
# window_sim.py —— 模拟课程助教窗口占满与压缩(纯 Python 3,无第三方依赖)
def count_tokens(text):
    cn = sum(1 for ch in text if "\\u4e00" <= ch <= "\\u9fff")   # 中文字符 1 个 ≈ 1 token
    return cn + (len(text) - cn + 3) // 4                       # 其余按 4 字符 ≈ 1 token
def join(messages, summary):
    parts = ["[纪要] " + summary] if summary else []
    parts += ["[%s] %s" % (m["role"], m["content"]) for m in messages]
    return "\\n".join(parts)
class Window:
    """上下文窗口:system 常驻;超限即压缩(滑窗 + 滚动纪要)。"""
    def __init__(self, system_prompt, limit):
        self.system_prompt = system_prompt   # 常驻块,永不压缩
        self.limit = limit                   # 窗口上限(token)
        self.history = []                    # 原文消息
        self.notes = []                      # 纪要:被压缩轮次提炼出的结论
        self.audit = []                      # 截断审计:每次压缩丢了什么
    def used(self):
        head = [{"role": "system", "content": self.system_prompt}]
        return count_tokens(join(head + self.history, self.summary()))
    def summary(self):
        return "纪要:" + "；".join(self.notes)
    def add(self, role, content):
        """追加一条消息;超限先压缩。返回(是否压缩, 压缩前占用, 压缩后占用)。"""
        self.history.append({"role": role, "content": content})
        before = self.used()
        if before <= self.limit:
            return False, before, before
        self.compress()                     # 超限 → 压缩
        return True, before, self.used()
    def compress(self):
        """滑窗:原文只留最近 2 条;滚动纪要:丢弃轮次的助手结论提炼保留。"""
        old, self.history = self.history[:-2], self.history[-2:]
        added = [m["content"] for m in old if m["role"] == "assistant"]
        self.notes.extend(added)
        self.audit.append("丢弃 %d 条原文,纪要新增 %d 句结论" % (len(old), len(added)))
def main():
    win = Window("你是课程助教。仅依据课程资料回答,没有依据时说不知道。", limit=290)
    events = [
        ("user", "主键和外键有什么区别?"),
        ("tool", "检索结果:主键唯一标识一行记录,不能为空、全表唯一;外键引用另一张表的主键,子表该列的值必须在父表主键中存在或为 NULL,以此保证引用完整性。"),
        ("assistant", "结论:主键管本表唯一,外键管跨表引用,杜绝悬空引用。"),
        ("user", "那 CASCADE 会删掉父表行吗?"),
        ("tool", "检索结果:CASCADE 级联删除:父表行被删除时,数据库自动删除子表中所有引用它的行;适合父子数据同生共死的场景,但子行巨大时锁表时间长。"),
        ("assistant", "结论:会,删父表行时子表引用行被自动连带删除。"),
        ("user", "SET NULL 和 CASCADE 有什么不同?"),
        ("tool", "检索结果:SET NULL 不删除子表行,而是把子表外键列置为 NULL,前提是该列允许空值;适合父记录删除后子记录仍要保留的场景。"),
        ("assistant", "结论:SET NULL 只置空外键不删行,CASCADE 连坐删除。"),
        ("user", "那 RESTRICT 又是什么意思?"),
        ("tool", "检索结果:RESTRICT 与 NO ACTION 都拒绝删除被引用的父表行:只要有子行引用,删除直接报错;区别仅在检查时机(立即 vs 语句结束)。"),
        ("assistant", "结论:RESTRICT 直接拒绝删除,子行存在就报错。"),
        ("user", "给学员出两道练习题吧?"),
        ("tool", "检索结果:练习题模板:①选择题覆盖定义辨析;②简答题要求举例说明两种 ON DELETE 行为的差异,参考答案见课程资料。"),
        ("assistant", "结论:已按模板出题,题目与答案都回指资料章节。"),
    ]
    print("课程助教多轮对话 · 窗口上限 = %d token" % win.limit)
    for role, content in events:
        cut, before, after = win.add(role, content)
        if cut:
            print("%-10s 超限!%d > %d → 压缩后 %d(利用率 %d%%)" % (role, before, win.limit, after, after * 100 // win.limit))
            print("   审计:" + win.audit[-1])
            print("   窗口内:原文 %d 条 + %s" % (len(win.history), win.summary()[:26] + "…"))
        else:
            print("%-10s 占用 %d/%d(利用率 %d%%)" % (role, before, win.limit, before * 100 // win.limit))
if __name__ == "__main__":
    main()
\`\`\`

The script produces two compressions; each audit line reports how many raw messages were dropped and how many conclusions were added. Delete \`self.notes.extend(added)\` inside \`compress\` and run again: after the second compression the assistant no longer remembers that "primary keys keep this table unique". Sliding without summarising loses the information completely.

## Utilisation and truncation audits

Window utilisation is this turn's input tokens divided by the window limit. OpenAI-compatible APIs return \`usage.prompt_tokens\` in every response, so it is directly measurable. Maintain a utilisation curve and set two thresholds: seventy percent is a warning that starts summarisation or sliding; ninety percent forces compression.

A truncation audit records which turns and tool results each compression discarded, then answers three questions: does it affect a rule (if a system-prompt clause vanishes, does the three-part format still hold); a fact (if the student's "starting from zero" background is lost, does the wording drift); or evidence (if the retrieval behind an answer is deleted, does the citation lose its source)? Only when all three are negative is compression safe.

The model usually does not know it was truncated. Deleted content does not announce itself, so compression should be recorded explicitly, for example in the summary, and an audit log retained.

Window management addresses capacity; it cannot address contradictory content or injected instructions inside the window, which require isolation and filtering. The window should hold only what this turn needs, and long tasks require external memory.
`;export{e as default};