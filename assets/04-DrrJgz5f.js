var e=`---
title: "Vector retrieval and semantic memory: embedding representation and similarity recall"
date: 2026-09-03
category: ai-basics
summary: "Vector retrieval encodes text as semantic vectors and recalls relevant chunks through chunking, embedding, similarity search and threshold filtering."
tags: [ai-agent, memory-retrieval]
keywords: [semantic retrieval, text embedding, chunking, cosine similarity, similarity threshold]
draft: false
---

Retrieval in course notes often fails on a mismatch in surface wording. A student asks whether a student ID may be entered twice, while the notes state that a primary key cannot repeat. The two sentences share little token overlap, so SQL equality and \`LIKE\` wildcard matching miss the relevant passage. Semantic memory closes the gap by encoding text as vectors and recalling passages by similarity. This section covers the mechanism, the five-stage retrieval pipeline, thresholds and context boundaries, and a runnable course-note index.

Retrieval settles location, not correctness. Whether a retrieved passage answers the question is decided during generation, and retrieved chunks sit at the same trust level as tool returns and web content.

## Semantic memory and vector retrieval

Semantic memory is the source layer kept outside the context window and fetched on demand. Course notes are long and updated frequently, so the full text cannot fit into context. They are split into chunks and indexed, and a small set of relevant chunks is retrieved when a question arrives. Vector retrieval is the main mechanism that implements this layer.

Text embedding is produced by a dedicated model. It maps a piece of text to a fixed-dimensional dense vector, and texts with similar meaning end up with nearby directions. These vectors come from an independent text-embedding model, not from the token representations inside a language model; the former serves external retrieval. The common similarity measure is cosine similarity:

$$
\\mathrm{sim}(q,d)=\\frac{q\\cdot d}{\\lVert q\\rVert\\lVert d\\rVert}
$$

Here sim ranges over [-1,1], with nearby directions scoring closer to 1. Vector retrieval embeds the question, compares it with every chunk vector and returns the top k. Keywords need not appear; the basis is distance between vectors.

| Retrieval mode | Matching basis | Handles paraphrase | Typical use |
| --- | --- | --- | --- |
| SQL equality | Field values match | No | Record lookup by ID |
| LIKE and full-text index | Surface tokens or term frequency | No; synonyms and rewrites are missed | Structured fields with known keywords |
| Vector retrieval | Vector similarity | Yes, within the embedding model's generalisation | Course notes dominated by meaning |

Scale is another motivation. A course-note corpus can contain thousands of chunks, and reading each chunk into context is slow and token-heavy. One embedding plus one nearest-neighbour query returns a few relevant chunks, reducing retrieval cost from the whole corpus to a handful of passages. When a corpus has only a few paragraphs that fit entirely in the window, or when queries always involve fixed keywords, SQL equality and keyword matching remain simpler and more predictable.

## Retrieval pipeline and its critical stages

The full pipeline has five stages: chunking, embedding, ingestion, top-k query and context assembly. Each stage constrains the quality of the next.

Chunking determines the smallest unit of retrieval and citation. If a chunk is too large, several topics share one vector and the whole chunk enters context on a hit. If it is too small, semantics are truncated and citations lose context. A common approach splits at section or paragraph boundaries, uses roughly 200–500 tokens per chunk and keeps 10–20 percent overlap so that a conclusion and its explanation are not separated. Chunk size is also bounded by the embedding model's input limit; \`text-embedding-3-small\`, for example, accepts 8192 tokens.

Embedding models come from two common sources. OpenAI's \`text-embedding-3-small\` outputs 1536 dimensions by default and accepts up to 8192 tokens per input; Sentence-Transformers' \`all-MiniLM-L6-v2\` outputs 384 dimensions and runs locally on CPU. A production system obtains vectors through an API or a local model:

\`\`\`python
from openai import OpenAI

client = OpenAI()

def embed_text(text):
    resp = client.embeddings.create(model="text-embedding-3-small", input=text)
    return resp.data[0].embedding  # 1536 dimensions by default
\`\`\`

Ingestion and querying are handled by a vector store. The minimal Chroma usage is shown below. The distance metric is set through \`configuration\` when the collection is created; the older \`metadata\` key is deprecated.

\`\`\`python
import chromadb

client = chromadb.PersistentClient(path="./course_vectors")
collection = client.get_or_create_collection(
    name="course_notes",
    configuration={"hnsw": {"space": "cosine"}},
)
collection.add(
    ids=["c01"],
    documents=["主键唯一标识一行记录，不能重复"],
    metadatas=[{"title": "主键与唯一性"}],
)
hits = collection.query(query_texts=["学号能填两个一样的吗"], n_results=3)
\`\`\`

Queries return chunks ordered by distance; the meaning of that distance is covered in the next section.

Model selection has three constraints. Every vector in one store must come from the same model and version; different embedding models have different dimensions and semantic spaces, so mixing them makes similarity meaningless. A model change invalidates all existing vectors and requires re-embedding the whole store, not only new chunks. Chinese or multilingual corpora need local testing: a small evaluation set of synonymous and unrelated questions should show a clear score gap, because English benchmark results cannot substitute for hit-rate checks on the actual corpus.

## Threshold, distance and context assembly

Vector stores return distance, not similarity. In cosine space Chroma returns cosine distance, the complement of cosine similarity, so smaller values mean closer matches. Threshold filtering applies to the converted similarity or to a maximum distance; treating distance directly as similarity reverses the comparison.

Even a score above threshold does not make a chunk trustworthy. Chunks enter context with source metadata — chunk ID, section and title — so the model can cite them and audits or evaluation can map a claim back to a specific chunk. Retrieved chunks share the trust level of tool returns and web content: they may be stale, incomplete or contaminated by instruction-like text in the source. The context boundary should state that these are retrieval results, may be incomplete or outdated, and that the model should say so when evidence is missing. Treating retrieved content as an instruction hands write authority over the corpus to external text.

Chunks are assembled into labelled context passages and placed in the call messages. Similarity scores can stay in logs and debugging output; they need not be sent to the model. Source metadata also supports citation tracing, quality statistics and failure diagnosis.

## Course-note index implementation

The demo replaces an embedding model with a character-bigram hash vector and a corpus of four database-course notes. It runs four questions, then adds a fifth chunk and repeats the second question. Hash vectors score similarity only through character overlap, so they demonstrate the pipeline and threshold but do not measure semantic generalisation; a production system should use the embedding model described in the previous section.

\`\`\`python
# vector_search.py -- course-note semantic retrieval demo (Python 3, no dependencies)
import math

DIM = 8192          # more buckets reduce hash collisions; low dimensions create spurious hits
MIN_SCORE = 0.10
TOP_K = 2

CORPUS = [
    {"id": "c01", "title": "主键与唯一性",
     "text": "主键唯一标识一行记录,不能重复也不能为空,一张表只能有一个主键。"},
    {"id": "c02", "title": "外键与引用完整性",
     "text": "外键引用他表的主键,外键列允许为空,为空代表尚未关联任何父记录。"},
    {"id": "c03", "title": "删除父记录的行为",
     "text": "删除父记录时,级联删除子行,或把外键置空,也可以直接拒绝删除。"},
    {"id": "c04", "title": "索引与写入性能",
     "text": "索引能加速查询,但每次写入都要同步维护索引,写入因此变慢。"},
]

def to_chars(text):
    """Keep Chinese characters only, dropping punctuation and Latin letters."""
    return "".join(ch for ch in text if "\\u4e00" <= ch <= "\\u9fff")

def stable_hash(pair):
    """Process-independent deterministic hash; Python's built-in hash is seeded per run."""
    value = 0
    for ch in pair:
        value = (value * 131 + ord(ch)) & 0xFFFFFFFF
    return value

def embed_text(text):
    """Teaching approximation: hash Chinese character bigrams, accumulate and normalise;
    a production system uses the text embedding model from the previous section."""
    vector = [0.0] * DIM
    chars = to_chars(text)
    for i in range(len(chars) - 1):
        vector[stable_hash(chars[i:i + 2]) % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vector))
    return [v / norm for v in vector] if norm > 0 else vector

def cosine_similarity(a, b):
    return sum(x * y for x, y in zip(a, b))

def search(question, corpus):
    """Compare the question vector with every chunk and return the top K above the threshold."""
    q_vec = embed_text(question)
    scored = [(cosine_similarity(q_vec, chunk["vector"]), chunk) for chunk in corpus]
    scored.sort(key=lambda item: item[0], reverse=True)
    return [(score, chunk) for score, chunk in scored[:TOP_K] if score >= MIN_SCORE]

def build_context(hits):
    """Join matched chunks into a source-labelled context for the course tutor."""
    parts = []
    for score, chunk in hits:
        parts.append("[资料 %s | %s | 相似度 %.3f]\\n%s"
                     % (chunk["id"], chunk["title"], score, chunk["text"]))
    return "\\n".join(parts)

def ask(question, corpus):
    print("提问: %s" % question)
    hits = search(question, corpus)
    if hits:
        print(build_context(hits))
    else:
        print("检索为空:相似度均低于阈值 %.2f——问法与资料差异过大,或资料未覆盖,应拒答" % MIN_SCORE)
    print("-" * 48)

def main():
    for chunk in CORPUS:  # ingestion: embed each chunk once
        chunk["vector"] = embed_text(chunk["text"])
    print("== 基础语料检索 ==")
    ask("老师,主键那一列能不能填两个一样的值?", CORPUS)
    ask("学号可以重复录入吗?", CORPUS)
    ask("外键列是必须填的吗?", CORPUS)
    ask("CREATE TABLE 的语法是什么?", CORPUS)
    print("== 补充语料后重查第 2 问 ==")
    extra = {"id": "c05", "title": "业务主键的选型",
             "text": "学号、订单号这类业务编号常被选作主键,同样不能重复,选定后不宜修改。"}
    extra["vector"] = embed_text(extra["text"])  # incremental ingestion: embed only the new chunk
    CORPUS.append(extra)
    ask("学号可以重复录入吗?", CORPUS)

if __name__ == "__main__":
    main()
\`\`\`

The output matches the design. The first question shares character bigrams such as 主键 and 不能 with c01 and hits it. The second exceeds no threshold until c05 is added, then hits that chunk. The third hits c02. The fourth asks about \`CREATE TABLE\` syntax, which the corpus does not cover, and returns nothing. \`DIM\` is 8192 to reduce hash collisions; at 256 the fourth question produces a spurious hit on c03 at about 0.145, contradicting the expected empty result. With \`MIN_SCORE\` at 0.05, the second question returns two low-scoring chunks, showing that the threshold handles refusal and noise reduction while a low score does not make a chunk answerable.

## Model choice, limits and failure modes

Retrieval quality is capped by corpus coverage. Content absent from the corpus cannot be recalled; chunking limits citation granularity; vector similarity measures closeness to a question, not factual truth. Answer correctness is still decided during generation.

| Symptom | Cause | Remedy |
| --- | --- | --- |
| A paraphrase returns nothing | Weak embedding or a phrasing absent from the corpus | Use a semantic embedding model; first check corpus coverage |
| High score, irrelevant answer | Semantic similarity does not establish truth | Treat chunks as evidence; evaluate with a hit-rate set |
| Every query scores low | Question lies outside the corpus | Reject below threshold; log frequent misses as corpus candidates |
| Results change after a model swap | New dimensions or semantic space | One model per store; re-embed the whole store on change |
| Mixed-language corpus retrieves poorly | A monolingual model represents one language weakly | Use a multilingual model or split stores by language |
| Old content after an update | Stale vectors were not removed | Update vectors when documents are added, edited or deleted |

## Key points

- Semantic relatedness is not surface relatedness; SQL equality and keyword matching cannot cover freely worded questions.
- The pipeline runs chunking, embedding, ingestion, top-k query and context assembly; a chunk is the unit of retrieval and citation.
- One store uses one embedding model and version; a model change requires full re-embedding; Chinese corpora need local tests.
- Chroma returns cosine distance rather than similarity; thresholds belong on similarity or the corresponding distance bound, and missing evidence should lead to refusal.
- Retrieved chunks are untrusted content; relevance does not imply correctness.
`;export{e as default};