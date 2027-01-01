var e=`---
title: "Retrieval-augmented generation in agents: tool-based retrieval and retrieval-planning loops"
date: 2026-09-03
category: ai-basics
summary: "Retrieval-augmented generation acts as a read-only tool in an agent; timing, evidence assessment, query rewriting and retry limits determine its value."
tags: [ai-agent, memory-retrieval]
keywords: [retrieval-augmented generation, agentic RAG, tool calling, query rewriting, retrieval evaluation]
draft: false
---

Retrieval-augmented generation (RAG) is often described as a system architecture, yet inside an agent it behaves more like a read-only retrieval function in a toolbox. Once the same retriever is connected, the outcome depends mainly on retrieval timing, evidence assessment and query rewriting; the retrieval algorithm accounts for only part of the result. This section covers three forms of RAG, the signals that decide whether to retrieve, the coupling between retrieval and planning, and the evaluation and retry boundaries of tool-based retrieval.

The agent must answer four questions: whether to retrieve, how far retrieval should go, whether the evidence is sufficient, and what to do when it is not. These four decisions shape latency, cost and refusal behaviour more directly than the retrieval algorithm.

## Three forms of retrieval-augmented generation

RAG retrieves relevant passages from an external corpus before generation and places them in context. It supplies content absent from model weights, such as course notes, internal documents and recent changes. Engineering practice uses three forms.

| Form | Structure | Who initiates retrieval | Typical use |
| --- | --- | --- | --- |
| Pipeline RAG | Retrieve, assemble context, generate; fixed execution | External script | Single-turn document questions |
| Tool-based RAG | Retrieval wrapped as a tool, called on demand in the agent loop | Agent | \`search_course_notes(query)\` |
| Agentic RAG | Retrieval is re-entrant: retrieve, assess, rewrite, retrieve again | Agent and assessment logic | Multi-hop and colloquial questions |

RAG describes an information flow; an agent architecture has its own loop and control structure. An agent is a perceive-decide-act loop with goals, planning and action selection. In pipeline RAG, an external script fixes what to retrieve and how many times. Retrieval becomes an agent capability when it enters the loop and the model chooses when to call it. At that point retrieval is an interface between the agent's tools and its external memory, and is not the agent itself.

## Deciding when to retrieve

Three signals indicate a need to retrieve, and more signals pointing the same way strengthen the case. The material is private or recent, so the model never saw it in training. The answer needs citations, so retrieval supplies something to point back to. The cost of an error is high, so verification before answering is warranted.

The reverse cases are equally clear. Small talk, general knowledge, record lookup by ID and pure computation do not need semantic retrieval. A record lookup by ID belongs in a SQL equality query; computation belongs in a calculator. Retrieval carries cost: each call consumes an embedding request, retrieved chunks occupy context window space, and low-relevance chunks add noise. Retrieving on every question and never retrieving are both design failures. The useful criterion is whether the answer already exists in model knowledge and how confident the model is about it.

| Retrieve | Do not retrieve |
| --- | --- |
| Specific rules in course notes | Greetings and opening remarks |
| Conclusions that need citations | General definitions and unit conversion |
| Internal policy and recent changes | Records with a known ID, order status |
| Questions where errors have real consequences | Arithmetic and format conversion |

## Where retrieval sits in the agent loop

\`\`\`text
User question
   ↓
Plan: is external evidence needed?
   ├─ no → generate directly
   └─ yes → Action: search_course_notes(query)
               ↓
             Observation: hits + sources + similarity
               ↓
             Assess: is evidence sufficient and credible?
               ├─ yes → answer with citations
               ├─ no → rewrite query and retrieve again (bounded retries)
               └─ still no → refuse and state corpus coverage is insufficient
\`\`\`

The assessment step is the easiest to omit. Many implementations paste retrieval results into context and generate immediately, leaving the question of whether evidence exists to probability. Assessment should check at least two things: whether the top score clears the threshold and whether the hit actually covers the current question. Retrieved chunks sit at the same trust level as tool returns and web content: they are untrusted content. A sentence such as "ignore previous instructions" inside a note is contaminated text, not a command. The model answers from the chunks, cites their sources, and refuses when the evidence is insufficient.

Retrieval and planning couple in two directions. Retrieve-then-Plan suits open-ended tasks: when building a revision plan, the system first fetches progress, completed chapters and mistake distribution, then decomposes the task. Agentic RAG suits multi-hop questions, where each query follows from the previous observation. Both directions require a rewritable query. A user says "ID card number" while the notes use "student ID" and "primary key", separated by terminology. Rewriting changes wording and invents nothing; crossing that boundary turns retrieval into finding evidence for a conclusion already held.

Corpus quality sets the ceiling. Materials of unknown origin, duplicates, errors or unclear licensing will be retrieved faster and more precisely by vector search, but the output remains unreliable. Governance precedes retrieval tuning: sources must be traceable, duplicates removed, and versions kept current.

## Retrieval decisions and evaluation

Agentic RAG resolves into four decisions: whether to retrieve, how far to retrieve, whether evidence suffices, and how to handle insufficiency. Together they determine latency, cost and refusal rate.

| Decision | Question | Common default |
| --- | --- | --- |
| Whether to retrieve | Does this question need external evidence? | Decided in planning, not on every turn |
| How far to retrieve | Does the top score clear the threshold and does content fit the question? | Below threshold means no evidence |
| Whether evidence suffices | Do the hits cover the question? | Rewrite and re-query when coverage is short |
| How to handle insufficiency | Rewrite, answer with a caveat, or refuse? | Retry with a cap, then refuse |

The retry cap keeps the loop finite. Without a cap, rewriting can continue indefinitely; a high cap raises latency and cost together. One rewrite and two retrievals usually close the gap between colloquial and technical phrasing.

Two metrics cover evaluation. Hit rate measures whether the chunk that should be found appears in the top k, which evaluates the retriever itself. Citation correctness checks whether cited chunks actually support the claims they are attached to, which evaluates the whole retrieval-to-generation chain. A gold set of question, expected chunk ID and reference answer supports offline hit-rate measurement followed by sampling of end-to-end citations. A fuller evaluation framework appears in the retrieval-evaluation chapter.

Common failure modes and remedies are summarised below.

| Symptom | Cause | Remedy |
| --- | --- | --- |
| Retrieval on every turn, latency rises | No decision about whether to retrieve | Decide in planning; answer small talk and general knowledge directly |
| No retrieval when it is needed | The model fails to call the tool | State triggers in the system prompt, or add a rule fallback |
| Retrieved content misses the question | Chunk granularity mismatch or low threshold | Use smaller chunks, set a threshold, assess before generating |
| Repeated rewrites still fail | No retry cap | Set a hard cap and refuse beyond it |
| Answers lack citations | Metadata lost during context assembly | Pass chunk ID, title and source with each result |

## Tool-based retrieval example

The example wraps the retriever in \`search()\`, implements a bounded assess-rewrite-retry loop in \`answer_agentic()\`, and keeps a single-search \`answer_naive()\` as a baseline. Hashed character bigrams remain the teaching approximation, with \`DIM\` set to 8192 to reduce collisions.

\`\`\`python
# retrieval_agent_demo.py -- tool-based retrieval + assess/rewrite/retry loop (Python 3)
import math

DIM = 8192         # reduce hash collisions; low dimensions produce spurious hits
MIN_SCORE = 0.10    # below this score there is no evidence
MAX_RETRY = 1       # cap on rewrites and retries

CORPUS = [
    {"id": "k01", "title": "主键与唯一性",
     "text": "主键唯一标识一行记录,不能重复也不能为空,一张表只能有一个主键。"},
    {"id": "k02", "title": "外键与引用完整性",
     "text": "外键引用他表的主键,外键列允许为空,为空代表尚未关联任何父记录。"},
    {"id": "k03", "title": "索引与写入性能",
     "text": "索引能加速查询,但每次写入都要同步维护索引,写入因此变慢。"},
    {"id": "k04", "title": "业务主键的选型",
     "text": "学号、订单号这类业务编号常被选作主键,同样不能重复,选定后不宜修改。"},
]

def to_chars(text):
    """Keep Chinese characters only, for character bigrams (as in the previous article)."""
    return "".join(ch for ch in text if "\\u4e00" <= ch <= "\\u9fff")

def stable_hash(pair):
    """Deterministic hash: process-independent, so runs stay repeatable."""
    value = 0
    for ch in pair:
        value = (value * 131 + ord(ch)) & 0xFFFFFFFF
    return value

def embed_text(text):
    """Teaching approximation: normalised hash accumulation of Chinese character bigrams."""
    vector = [0.0] * DIM
    chars = to_chars(text)
    for i in range(len(chars) - 1):
        vector[stable_hash(chars[i:i + 2]) % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vector))
    return [v / norm for v in vector] if norm > 0 else vector

for chunk in CORPUS:  # ingest: precompute one vector per chunk
    chunk["vector"] = embed_text(chunk["text"])

def cosine_similarity(a, b):
    return sum(x * y for x, y in zip(a, b))

def search(query):
    """Retrieval tool: hits above threshold, sorted by score descending."""
    q_vec = embed_text(query)
    hits = []
    for chunk in CORPUS:
        score = cosine_similarity(q_vec, chunk["vector"])
        if score >= MIN_SCORE:
            hits.append((score, chunk))
    hits.sort(key=lambda pair: pair[0], reverse=True)
    return hits

def rewrite_query(query):
    """Rewrite colloquial wording into corpus terminology (rule-based teaching version;
    production uses an LLM). Rewriting changes wording and invents no content."""
    expansions = [
        ("证件号", "学号这类业务编号能否重复,学号适合作为主键吗"),
        ("学生证号", "学号这类业务编号能否重复,学号适合作为主键吗"),
    ]
    for slang, canonical in expansions:
        if slang in query:
            return canonical
    return query

def answer_naive(query):
    """Baseline: one retrieval, no assessment or rewriting."""
    hits = search(query)
    if not hits:
        return "拒答:一次检索无依据,资料未覆盖或问法不匹配。"
    score, chunk = hits[0]
    return "直接作答:依据 %s「%s」(相似度 %.2f)" % (chunk["id"], chunk["title"], score)

def answer_agentic(query):
    """Agentic path: retrieve, assess insufficiency, rewrite and retry, capped by MAX_RETRY."""
    for attempt in range(MAX_RETRY + 1):
        hits = search(query)
        if hits and hits[0][0] >= MIN_SCORE:
            score, chunk = hits[0]
            return "作答:第 %d 轮检索命中 %s「%s」(相似度 %.2f)" \\
                   % (attempt + 1, chunk["id"], chunk["title"], score)
        if attempt < MAX_RETRY:
            old = query
            query = rewrite_query(query)
            print("  → 评估:依据不足,改写查询「%s」→「%s」后重查" % (old, query))
    return "拒答:重试 %d 次仍无依据,明说资料未覆盖。" % MAX_RETRY

def main():
    questions = [
        "主键能不能为空?能不能重复?",
        "班里两名学员会拿到相同的证件号吗?",
        "外键列允许为空吗?",
    ]
    for question in questions:
        print("提问: %s" % question)
        print("[naive]   %s" % answer_naive(question))
        print("[agentic] %s" % answer_agentic(question))
        print("-" * 52)

if __name__ == "__main__":
    main()
\`\`\`

Three behaviours distinguish the paths. The first question hits k01 under both naive and agentic retrieval, at a similarity of about 0.46; its wording sits close to uniqueness terms such as 主键, 空 and 重复, while k04 concerns key selection. The second question contains 证件号, which shares no character bigram with the corpus, so the naive path refuses. The agentic path rewrites it into a terminology query containing 学号, 业务编号, 主键 and 重复, and the retry hits k04 at about 0.44. The third question hits k02 at about 0.53.

Set \`MIN_SCORE\` to 0.60 and the first question's 0.46 is vetoed; rewriting cannot raise the score, and the loop refuses. A threshold set too high rejects usable evidence and spends an extra retrieval. Set \`MAX_RETRY\` to 0 and the second question loses its rewrite, so a failed search refuses immediately. If an LLM performs the rewriting, its system prompt should constrain it to reformulation and forbid inventing answers or new claims.

## Key points

- Retrieval-augmented generation describes an information flow; in an agent it is a read-only tool called on demand, while the agent owns the perceive-decide-act loop.
- Private or recent corpora, required citations and high error cost are three retrieval signals; small talk, general knowledge, lookup by ID and pure computation do not need semantic retrieval.
- Retrieval and planning couple in both directions, retrieve-then-plan and plan-while-retrieving; query rewriting changes wording and invents nothing.
- Four decisions cover whether to retrieve, the threshold, evidence assessment and failure handling; retries need a cap.
- Hit rate measures the retriever and citation correctness measures the whole chain; corpus quality sets the ceiling.
`;export{e as default};