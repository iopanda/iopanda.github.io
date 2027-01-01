var e=`---
title: 向量检索与语义记忆：嵌入表示与相似度召回
date: 2026-09-03
category: ai-basics
summary: 向量检索把文本编码为语义向量，通过切块、嵌入、相似度召回与阈值过滤，在词形不匹配时取回相关资料。
tags: [ai-agent, memory-retrieval]
keywords: [语义检索, 文本嵌入, 切块, 余弦相似度, 相似度阈值]
draft: false
---

课程资料检索中的典型困难，来自提问措辞与资料表述之间的词形差异。学员问「学号能否重复录入」，资料写明「主键不能重复」，两句话几乎没有共享的词面成分，SQL 等值查询与 \`LIKE\` 模糊匹配都难以命中。语义记忆把资料编码成向量并按相似度取回片段，由此补上词形匹配留下的缺口。本节讨论语义记忆与向量检索的机制、五步检索流程、阈值与上下文边界，以及一个可运行的课程资料检索示例。

检索解决的是定位问题。命中的片段是否足以回答问题，需要生成阶段结合上下文判断；检索片段也与工具返回、网页内容处于同一可信度等级。

## 语义记忆与向量检索

语义记忆指保存在上下文窗口之外、按需取回的资料层。课程讲义篇幅长、更新频繁，无法整本放入上下文，通常切成块后建立索引，在回答问题时检索少量相关片段。向量检索是承载这一层的主要机制。

文本嵌入（text embedding）由专用模型完成。模型把一段文本映射为固定维度的稠密向量，语义相近的文本在向量空间中方向接近。这里的向量来自独立的文本嵌入模型，与语言模型内部的 token 表示不同，前者服务于外部检索。常用相似度度量为余弦相似度：

$$
\\mathrm{sim}(q,d)=\\frac{q\\cdot d}{\\lVert q\\rVert\\lVert d\\rVert}
$$

其中 $\\mathrm{sim}$ 的取值范围是 [-1,1]，方向越接近，取值越接近 1。向量检索把提问编码成向量，与库中每个块的向量比较相似度并取前 k 个。整个过程不要求关键词出现，依据是向量之间的距离。

| 取回方式 | 匹配依据 | 处理同义表述的能力 | 典型场景 |
| --- | --- | --- | --- |
| SQL 等值查询 | 字段值相等 | 不具备 | 按 ID 读取档案 |
| LIKE 与全文索引 | 字面词形或词频 | 不具备，同义词与改写容易遗漏 | 已知关键词的结构化字段 |
| 向量检索 | 向量相似度 | 具备，依赖嵌入模型的泛化 | 语义为主的课程资料 |

规模是向量检索的另一项动因。讲义按块计可达上千块，逐块读入上下文既慢又消耗 token；一次嵌入加一次近邻查询只返回少量相关块，取回成本从整本资料降到若干片段。资料只有几段、可以整段进入窗口，或查询总围绕固定关键词展开时，SQL 等值查询与关键词匹配更简单，结果也更可控。

## 检索流程与关键环节

完整的向量检索包含切块、嵌入、入库、top-k 查询与上下文拼装五个环节，每个环节的产物都会限制后续质量。

切块（chunking）决定检索与引用的最小单位。块过大时多个主题混在同一向量中，命中后只能整块进入上下文；块过小时语义被截断，引用失去上下文。常见做法是在小节或段落边界切分，每块约 200–500 token，相邻块保留 10%–20% 的重叠，避免结论与解释被边界切断。块大小还受嵌入模型的输入上限约束，例如 \`text-embedding-3-small\` 的上限为 8192 token。

嵌入模型有两类常见来源。OpenAI 的 \`text-embedding-3-small\` 默认输出 1536 维、单条输入上限为 8192 token；Sentence-Transformers 的 \`all-MiniLM-L6-v2\` 输出 384 维，可在本地 CPU 上运行。实际系统通过 API 或本地模型产生向量：

\`\`\`python
from openai import OpenAI

client = OpenAI()

def embed_text(text):
    resp = client.embeddings.create(model="text-embedding-3-small", input=text)
    return resp.data[0].embedding  # 默认 1536 维
\`\`\`

入库与查询交给向量库。Chroma 的最小用法如下；距离度量需要在创建集合时通过 \`configuration\` 指定，旧版的 \`metadata\` 键写法已弃用。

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

查询返回按距离排序的块，距离的具体含义见下一节。

模型选择有三条约束。同一个库中的向量必须由同一模型、同一版本产生；嵌入模型不同，向量维度与语义空间都不同，混合使用会让相似度失去意义。更换模型后旧向量全部作废，必须重建全库索引，不能只嵌入新增块。中文或多语语料需要在真实问法上自测：用同义问法与无关问法构成小评测集，确认前者得分明显更高；英文基准上的表现不能替代本地语料上的命中率检查。

## 阈值、距离与上下文拼装

向量库返回的是距离。Chroma 在 cosine 空间下返回余弦距离，即 1 减去余弦相似度，数值越小表示越相似。阈值过滤应作用于转换后的相似度，或直接使用距离上限；把距离直接当作相似度比较，会让过滤方向相反。

即使分数高于阈值，命中片段也不能无条件信任。片段必须带来源元数据（块 ID、章节、标题）进入上下文，模型据此标注引用，审计与评测也能回指到具体块。检索片段与工具返回、网页内容处于同一可信度等级：它们可能过期、残缺，或被资料文本中的指令污染。上下文中的边界说明应明确这些片段来自检索、可能不完整或过期，在缺乏依据时应当说明。将检索内容当作指令处理，等于把资料库的写权限交给外部文本。

命中片段按来源标注与原文拼成上下文段落，再放入调用消息。相似度分数可以留在日志与调试信息中，不必交给模型。来源元数据同时服务于引用回指、质量统计与故障定位。

## 课程资料向量库实现

为了验证五步流程，示例用字符二元组哈希向量代替嵌入模型，语料为四段数据库课程资料，先执行四个问题，再补充第五个块并重复第二个问题。哈希向量只在字符层面重叠时产生相似度，因此它演示流程与阈值，不衡量语义泛化；真实系统应换成上一节所述的嵌入模型。

\`\`\`python
# vector_search.py —— 课程资料语义检索演示(纯 Python 3,无第三方依赖)
import math

DIM = 8192          # 高维桶降低哈希碰撞;低维容易把无关提问撞成假命中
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
    """只保留中文字符,去掉标点与英文,便于做字符二元组。"""
    return "".join(ch for ch in text if "\\u4e00" <= ch <= "\\u9fff")

def stable_hash(pair):
    """进程无关的确定性哈希(Python 内置 hash 每次运行会换种子,不可用)。"""
    value = 0
    for ch in pair:
        value = (value * 131 + ord(ch)) & 0xFFFFFFFF
    return value

def embed_text(text):
    """教学近似版 embedding:中文字符二元组哈希累加后归一化;
    真实系统换用上一节所述的文本 embedding 模型。"""
    vector = [0.0] * DIM
    chars = to_chars(text)
    for i in range(len(chars) - 1):
        vector[stable_hash(chars[i:i + 2]) % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vector))
    return [v / norm for v in vector] if norm > 0 else vector

def cosine_similarity(a, b):
    return sum(x * y for x, y in zip(a, b))

def search(question, corpus):
    """提问向量与每块向量比余弦,返回超过阈值的前 TOP_K 块。"""
    q_vec = embed_text(question)
    scored = [(cosine_similarity(q_vec, chunk["vector"]), chunk) for chunk in corpus]
    scored.sort(key=lambda item: item[0], reverse=True)
    return [(score, chunk) for score, chunk in scored[:TOP_K] if score >= MIN_SCORE]

def build_context(hits):
    """命中的块拼成带来源标注的上下文,交给课程助教。"""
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
    for chunk in CORPUS:  # 入库:给每块算好向量
        chunk["vector"] = embed_text(chunk["text"])
    print("== 基础语料检索 ==")
    ask("老师,主键那一列能不能填两个一样的值?", CORPUS)
    ask("学号可以重复录入吗?", CORPUS)
    ask("外键列是必须填的吗?", CORPUS)
    ask("CREATE TABLE 的语法是什么?", CORPUS)
    print("== 补充语料后重查第 2 问 ==")
    extra = {"id": "c05", "title": "业务主键的选型",
             "text": "学号、订单号这类业务编号常被选作主键,同样不能重复,选定后不宜修改。"}
    extra["vector"] = embed_text(extra["text"])  # 增量入库:只嵌新块
    CORPUS.append(extra)
    ask("学号可以重复录入吗?", CORPUS)

if __name__ == "__main__":
    main()
\`\`\`

脚本输出与设计意图一致。第一个问题包含「主键」「不能」等与 c01 重叠的字符二元组，命中 c01；第二个问题在补充语料前没有任何块超过阈值，补充 c05 后命中；第三个问题命中 c02；第四个问题涉及 \`CREATE TABLE\` 语法，语料没有对应内容，检索返回空。\`DIM\` 取 8192 以降低哈希碰撞；取 256 时，第四个问题会因碰撞得到约 0.145 的假命中，文字描述与运行结果不一致。将 \`MIN_SCORE\` 调到 0.05 后，第二个问题会带回两个低分块，说明阈值承担拒答与降噪的职责，低分块并不因此具备回答问题的能力。

## 选型边界与常见故障

检索质量的上限由语料覆盖决定。资料中不存在的内容无法被召回，切块质量限制引用粒度，向量相似度只判断「与问题接近」，不判断事实正确。回答正确性仍由生成阶段结合上下文判断。

| 症状 | 原因 | 处理 |
| --- | --- | --- |
| 换一种说法就查不到 | 嵌入表示弱，或语料未覆盖该说法 | 换用真实语义模型；先确认语料是否包含对应内容 |
| 相似度高但答非所问 | 语义相似不等于事实正确 | 片段只作参考，由模型结合上下文判断；建立命中率评测集 |
| 所有查询分数都低 | 问题超出语料范围 | 阈值过滤并拒答；把高频未命中问法整理成语料补充清单 |
| 换模型后结果全变 | 新模型维度或语义空间不同 | 同库同模型；换模型时全库重嵌 |
| 中英混排资料命中差 | 单语模型对多语文本表示较弱 | 选择多语嵌入模型，或按语言分库检索 |
| 资料更新后仍查到旧内容 | 旧向量未同步删除 | 文档增删改时同步更新向量库 |

## 要点

- 语义相关与词形相关不等价，SQL 等值查询与关键词匹配无法覆盖措辞自由的提问。
- 流程包含切块、嵌入、入库、top-k 查询与上下文拼装；块是检索与引用的基本单位。
- 同一个库只使用一个嵌入模型与版本；更换模型需要全库重嵌；中文语料需要自测。
- Chroma 返回余弦距离而非相似度；阈值应作用于相似度或距离的对应关系，无依据时拒答。
- 检索片段属于不可信内容，相关性不等于正确性。
`;export{e as default};