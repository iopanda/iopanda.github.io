var e=`---
title: 会话记忆的压缩策略：滑动窗口、滚动摘要与关键事实
date: 2026-09-03
category: ai-basics
summary: 全量重放带来 token、超窗与注意力三类代价；以滚动摘要、近期原文与关键事实通道组合，在窗口预算内维持长对话关键信息。
tags: [ai-agent, memory-retrieval]
keywords: [会话记忆, 滑动窗口, 滚动摘要, 关键事实抽取, 上下文压缩]
draft: false
---

会话记忆让模型在本会话内保持连续性。模型本身无状态，应用每次调用都要把历史消息重新装配进请求；最直接的实现是保存完整消息列表并全量重放。该方案保真、实现简单，但输入 token、超窗概率与注意力稀释会随轮数同步增长。本节分析完整历史的代价，比较滑动窗口、滚动摘要与关键事实抽取三类压缩技术，并实现一个由滚动摘要、最近 N 轮原文和事实通道组成的会话记忆对象。

## 会话记忆的重放机制

会话记忆（conversation memory）指应用保存消息列表，并在每次模型调用时将其拼入 messages。模型在第 10 轮能够引用第 1 轮内容，原因在于第 1 轮消息仍位于请求中，模型内部并未保存状态。

\`\`\`python
# 最朴素的会话记忆：每轮追加，下次调用全量重发
messages = [
    {"role": "system", "content": "回答课程问题，仅依据课程资料。"},
    {"role": "user", "content": "主键和外键有什么区别？"},
    {"role": "assistant", "content": "主键唯一标识本表记录；外键引用他表主键。"},
]
\`\`\`

每轮问答新增两条消息，课程助教还会附加工具结果与检索片段，单条可能有数百 token。随着轮数增加，输入规模线性增长，压缩因此成为会话记忆对象必须处理的问题：在窗口预算内选择给模型查看的历史范围。

## 完整历史的代价与压缩触发

全量重放保留全部细节，但三类代价随轮数恶化。

| 代价 | 机制 | 后果 |
|---|---|---|
| token 成本 | 历史线性累积，每轮按输入计费 | 对话越长，输入费用越高 |
| 超窗风险 | 输入与输出之和接近窗口上限 | 返回上下文长度超限错误（例如 OpenAI API 的 context_length_exceeded），或由框架静默截断，通常丢弃最旧内容 |
| 注意力稀释 | 输入越长，模型对早期内容的遵循越不稳定 | 第 2 轮的约定在第 30 轮难以生效 |

取舍在于完整历史与摘要历史之间：完整历史保真、可回看、成本高；摘要历史节省 token、延迟低、丢失细节。工程上通常按信息年龄分级：最近若干轮保留原文，以支持追问细节和指代前文；更早的轮次只保留语义，即事实、结论与承诺。会议纪要的处理方式类似，逐字记录并非目标，决议与待办才是需要保留的部分。

压缩可由两个信号触发：轮数超过阈值（例如 20 轮），或 token 占用达到窗口预算的 70%–80%。两者都是经验阈值，需要结合模型窗口、消息长度与延迟要求调整。后文的演示使用轮数触发，以便结果可复现。

## 三类压缩技术

### 滑动窗口

滑动窗口（sliding window）只保留最近 N 轮原文，更早的消息直接丢弃。实现只需对消息列表切片，代价是硬遗忘：被移除的内容不会出现在后续请求中。学员在第 2 轮说明零基础，到第 20 轮提问时，该信息已经不在窗口内。滑动窗口适合对早期内容依赖较低的短会话，不适合需要跟踪学员背景的长期辅导。

### 滚动摘要

滚动摘要（rolling summary）把被丢弃的轮次交给摘要器，由模型生成一段纪要，例如要求「用三句话总结这段对话，保留事实、结论与承诺」。纪要被放在 system 消息之后，利用输入开头的显著性，并随压缩追加；纪要自身增长到配额上限时，再对纪要做一次压缩，形成「纪要的纪要」。

该方案保留早期语义，但每次压缩都需要一次模型调用，增加 token 成本与延迟。摘要还可能失真：概括会丢失细节，也可能只保留助教结论，遗漏学员自述的零基础背景。

### 关键事实抽取

关键事实抽取（key-fact extraction）不压缩对话文本，改为抽取结构化事实条目，例如学员水平、偏好、进度和待办承诺。每条事实独立存储，同名键覆盖旧值：学员后来表示学过 SQL，原来的零基础取值会被替换。抽取可以由规则完成，例如关键词匹配，也可以由模型输出 JSON。后续章节会把该通道扩展为学员档案。

摘要与事实承担不同职责。摘要提供可回顾的对话梗概，事实提供可更新、可查询的决策依据；在记忆对象中，两者是独立通道。

| 技术 | 保留内容 | 丢失内容 | 成本 | 适用场景 |
|---|---|---|---|---|
| 滑动窗口 | 最近 N 轮原文 | 更早的全部内容 | 最低 | 对早期内容依赖低的短会话 |
| 滚动摘要 | 早期语义，一段纪要 | 细节措辞，可能失真 | 每次压缩一次模型调用 | 需要保留语义的中长会话 |
| 关键事实抽取 | 结构化事实条目 | 非事实的过程性内容 | 抽取调用与 schema 维护 | 跟踪背景与承诺 |

实际系统通常组合使用三种技术：滚动摘要保留早期语义，最近 N 轮原文保留近期细节，事实通道保留决策依据。

## 会话记忆对象的实现

会话记忆对象在每轮执行写入、检查、压缩与组装。写入保存新消息；检查判断轮数或 token 是否超限；触发压缩时，最旧的轮次进入摘要器，原文只保留最近 N 轮；组装阶段输出关键事实、滚动摘要与最近 N 轮原文。MemGPT 的分层记忆把类似的换页思想系统化：完整对话相当于外部存储，滚动摘要是被换出的页面，最近轮次是常驻工作集。

\`\`\`text
写入：每轮 add（学员提问 / 助手回答 / 工具结果）
  ↓
检查：轮数超限，或 token 超预算？
  ├─ 否 → 原样保留
  └─ 是 → 压缩：最旧轮次 → 压缩器 → 滚动摘要；原文只留最近 N 轮
  ↓
组装：render() 输出 [关键事实 + 滚动摘要 + 最近 N 轮原文]
\`\`\`

与上下文窗口管理的区别在于抽象层次。窗口管理关注预算如何分配、滑窗位置与信息前置；会话记忆对象把「纪要 + 最近 N 轮」封装为可复用组件，并加入事实通道。

以下代码实现三种模式：全量历史（full）、滑动窗口（window）与摘要加最近 N 轮（summary）。演示使用助手结论近似摘要器，事实抽取使用关键词规则。

\`\`\`python
# conv_memory.py —— 会话记忆：全量 / 滑窗 / 摘要+最近N轮（纯 Python 3，无第三方依赖）
def count_tokens(text):
    """粗略估算 token：中文字符 1 字约 1 token，其余按 4 字符约 1 token。"""
    cn = sum(1 for ch in text if "\\u4e00" <= ch <= "\\u9fff")
    return cn + (len(text) - cn + 3) // 4

class ConversationMemory:
    """三种模式共用同一接口；摘要模式用助手结论近似真实摘要器。"""
    def __init__(self, mode, keep_rounds, limit):
        self.mode = mode                # full / window / summary
        self.keep_rounds = keep_rounds  # 最多保留几轮原文（每轮两条消息）
        self.limit = limit              # 上下文预算（token），仅用于统计与提示
        self.history = []               # 原文消息
        self.summary = ""               # 滚动摘要：超长截断，模拟「纪要的纪要」
        self.facts = {}                 # 关键事实：同名覆盖
        self.compact_count = 0          # 压缩次数（仅 summary 模式递增）

    def add(self, role, content):
        """写入一条消息；full 全量保留，window 超轮丢弃，summary 超轮入纪要。"""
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
        """组装本轮上下文：关键事实 → 滚动摘要 → 最近 N 轮原文。"""
        parts = []
        if self.facts:
            parts.append("[关键事实] " + "；".join("%s=%s" % (k, v) for k, v in self.facts.items()))
        if self.summary:
            parts.append("[滚动摘要] " + self.summary)
        parts += ["[%s] %s" % (m["role"], m["content"]) for m in self.history]
        return "\\n".join(parts)

    def compact(self):
        """最旧一轮的助手结论并入滚动摘要，用户原文丢弃（演示盲区）；纪要超长截断。"""
        old, self.history = self.history[:2], self.history[2:]
        notes = [m["content"] for m in old if m["role"] == "assistant"]
        if notes:
            self.summary = (self.summary + "；" if self.summary else "") + notes[0]
        if count_tokens(self.summary) > 150:
            self.summary = self.summary[-150:]
        self.compact_count += 1

    def extract_facts(self, content):
        """关键事实抽取（演示版）：命中关键词即写入，再次出现则覆盖。"""
        rules = {"学员水平": "零基础", "待办": "出三道题"}
        for key, value in rules.items():
            if value in content:
                self.facts[key] = value

def build_events():
    """构造 25 轮辅导对话：第 1、2 轮埋两条关键事实，之后循环提问。"""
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
    over = "超预算" if mem.used() > limit else "正常"
    print("%-8s | 占用 %4d/%d %s | 压缩 %2d 次 | 零基础:%s | 三道题:%s" % (
        mode, mem.used(), limit, over, mem.compact_count,
        recall_of(mem, "零基础"), recall_of(mem, "三道题")))

def main():
    limit = 900
    events = build_events()
    print("课程助教 25 轮辅导对话 · 上下文预算 = %d token" % limit)
    print("--- 同一份对话，三种会话记忆配置 ---")
    run("full", events, limit, keep_rounds=4)
    run("window", events, limit, keep_rounds=4)
    run("summary", events, limit, keep_rounds=4)

if __name__ == "__main__":
    main()
\`\`\`

运行结果如下（预算 900 token，保留最近 4 轮）：

\`\`\`text
课程助教 25 轮辅导对话 · 上下文预算 = 900 token
--- 同一份对话，三种会话记忆配置 ---
full     | 占用 1161/900 超预算 | 压缩  0 次 | 零基础:True | 三道题:True
window   | 占用  190/900 正常 | 压缩  0 次 | 零基础:False | 三道题:False
summary  | 占用  350/900 正常 | 压缩 21 次 | 零基础:True | 三道题:True
\`\`\`

全量模式保留全部原文，也保留了早期事实，但输入规模超过预算；滑动窗口占用最低且不触发压缩，却把两条早期事实移出了窗口；摘要加最近 N 轮把占用控制在预算内，并通过事实通道保留零基础与出题待办。若注释掉 \`self.extract_facts(content)\` 一行，摘要模式会丢失「零基础」：纪要只浓缩助手结论，且会截断，事实通道才逐字保留决策依据。把 \`keep_rounds\` 从 4 调整为 10，两种压缩模式的占用和召回会相应变化。

## 边界与排错

| 症状 | 原因 | 处理 |
|---|---|---|
| 压缩后忘记学员基础 | 纪要只浓缩助手结论，遗漏用户自述 | 关键事实走独立通道，不仅处理助手消息 |
| 每轮都触发压缩 | 阈值过低，或存在超大单条消息 | token 与轮数双条件触发；超大消息在源头截断 |
| 纪要越长越无效 | 纪要自身膨胀，中段信息被稀释 | 纪要放在 system 之后；超过配额时压缩纪要 |
| 压缩成本与延迟偏高 | 每次压缩都是一次模型调用 | 放宽阈值、后台异步压缩、规则抽取兜底 |

会话记忆只覆盖当前会话。会话结束时历史被清空或转存，「重启后仍记得」属于外部存储的职责。压缩丢失细节是设计取舍，需要在压缩前明确哪些细节必须保留并通过事实通道保护，再决定压缩强度。压缩动作还应留下审计记录，避免模型在无提示的情况下失去关键状态。

## 要点

- 会话记忆依赖应用在每次调用时重放消息列表；模型本身不保留状态。
- 全量历史的 token 成本、超窗风险与注意力稀释随轮数增长，需要按信息年龄分级保留。
- 滑动窗口实现简单但硬遗忘；滚动摘要保留早期语义但会失真；关键事实抽取保留可更新的决策条目。
- 组合方案由最近 N 轮原文、滚动摘要与事实通道组成，可在预算内保持关键信息。
- 压缩质量以占用是否封顶和关键事实是否可召回为验收指标；压缩动作需要审计记录。
`;export{e as default};