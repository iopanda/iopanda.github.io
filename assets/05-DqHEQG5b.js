var e=`---
title: Tokens and embeddings: Subword tokenization and semantic vectors
date: 2026-09-02
category: ai-basics
summary: How subword tokenization and embeddings turn text into model inputs, and how token counts constrain context windows, billing, latency and retrieval quality.
tags: [tokenization, embeddings]
keywords: [subword tokenization, byte-pair encoding, word embeddings, cosine similarity, vector search, retrieval-augmented generation]
draft: false
---

A neural network is built from matrix multiplication and activation functions, and it operates on floating-point values. Text consists of discrete symbols without an inherent numeric magnitude, so a text model must first convert its input into numbers. The quality of that conversion limits what every later layer can learn.

The simplest approach is one-hot encoding: each vocabulary entry receives an index and is expanded into a vector with a single 1 and zeros elsewhere. In a vocabulary of "cat", "dog" and "plane", the three tokens become \`[1,0,0]\`, \`[0,1,0]\` and \`[0,0,1]\`. The approach has two structural defects. Dimensionality equals vocabulary size, so a 100,000-word vocabulary requires 100,000-dimensional vectors whose storage and computation are impractical. Distinct one-hot vectors are orthogonal and share the same angle, so the distance from "cat" to "dog" equals the distance from "cat" to "plane"; the representation carries no information about semantic relatedness. Tokenization and embeddings address these two problems respectively.

## Subword tokenization and token counts

Tokenization splits raw text into units, each called a token. Context windows, billing and generation latency are all measured in tokens, and the choice of granularity trades vocabulary size against sequence length and semantic completeness.

| Granularity | Method | Strength | Limitation |
|---|---|---|---|
| Word | Split whole words at spaces and punctuation | Complete meaning, fewer tokens | Vocabulary grows; Chinese lacks spaces; new words are missed |
| Character or byte | One token per character or byte | Tiny vocabulary, no out-of-vocabulary tokens | Long sequences, information overly fragmented |
| Subword | Keep common words whole and split rare ones | Bounded vocabulary, covers new words | Merge rules must be learned |

Every mainstream model — GPT, Llama and BERT — uses subword tokenization. Byte-pair encoding (BPE) starts from characters, writing \`lower\` as \`l o w e r\`, counts how often adjacent units occur, and repeatedly merges the most frequent pair until the vocabulary reaches its target size. After training, segmentation follows the learned rules: match the longest available piece in the vocabulary and split recursively when no match exists. The word \`lower\` can be encoded as one token, \`lowest\` may become \`low\` and \`est\`, and an unseen \`ipod\` splits into \`i\` and \`pod\`. BPE originated as a data compression algorithm and was introduced to neural machine translation by Sennrich et al. in 2016.

WordPiece follows a similar procedure with a different merge criterion: it selects the pair that increases the likelihood of the training corpus under the tokenized language model the most, and BERT uses this scheme. The GPT family uses byte-level BPE, which encodes text as UTF-8 bytes before merging, so any script, symbol or emoji can be represented. Reference vocabulary sizes are about 100,000 for GPT-4 (cl100k_base), about 128,000 for Llama 3 and about 30,000 for BERT.

Token density varies by language. English separates words with spaces, and frequent words plus common suffixes are often merged, so a word costs roughly one to two tokens; a common rule of thumb is that 100 tokens correspond to about 75 English words. Chinese has no spaces and its character combinations are nearly unbounded, so BPE mainly merges frequent adjacent character pairs such as 我们 and 模型. A Chinese character costs roughly one to two tokens, more for rare characters, and an 8K window holds only about four to five thousand characters. In code, spaces, indentation, operators and line breaks all count, and long identifiers are split. Emoji are composed of several bytes or code points and often cost two to three tokens or more. Token count determines four engineering quantities at once: the context window limit, the cost charged for input and output, the latency to the first token and the generation rate, and the risk of silent truncation when the input exceeds the window. Practice should measure with the tokenizer of the target model before compressing prompts or documents; estimating from character count systematically underestimates Chinese text.

## Embeddings and representation learning

An embedding maps each token to a dense vector of fixed dimension, say 4096 floats, which serves as the input to the first layer. The lookup can be described as follows: tokenization produces a token sequence, each token becomes an integer ID, and the ID selects one row of the embedding matrix. The central property is that tokens with similar meaning lie close together in the vector space. word2vec (2013) offered the classic example \`king - man + woman ≈ queen\`, showing that word vectors support a degree of semantic arithmetic.

The embedding matrix has shape "vocabulary size × hidden size", and its entries are updated during pretraining by backpropagation. The lookup operation contains no trainable parameters; the matrix entries are trainable. When the model predicts the next token incorrectly, gradients adjust the vectors of the tokens in that context. Semantic structure therefore emerges as a statistical regularity of the corpus rather than being defined by hand.

The benefit and the cost of this approach both appear in the parameter budget. One-hot dimensionality grows with the vocabulary, while an embedding compresses each token to a fixed dimension and makes similarity measurable through vector angles. The cost is that the embedding matrix can consume a substantial share of parameters. Under published configurations, GPT-2 small has a vocabulary of 50,257 and a hidden size of 768, giving about 38.6 million embedding parameters; Llama 3 8B has 128,256 and 4096, giving about 525 million, roughly 6.5 percent of its eight billion parameters. The embedding layer is often one of the largest single parameter blocks, yet its function is limited to lookup; most computation occurs in later layers.

Token embeddings and text embeddings should be distinguished. Token embeddings sit inside the model as the input to every layer and are learned jointly with language-model pretraining. Text embeddings sit outside the model and encode a sentence or passage into a single vector, usually trained with a contrastive objective or accessed through an API; OpenAI's \`text-embedding-3-small\`, for example, returns 1536-dimensional vectors. Their uses include semantic search, clustering, deduplication and recommendation.

Embeddings contain no positional information, which later mechanisms must supply. A lookup depends only on the token, and "the cat chased the dog" and "the dog chased the cat" contain the same token set, so their looked-up vectors are identical even though the meanings are opposite. An embedding answers which words appear, not in what order they appear. Position must be injected by a separate positional encoding, and information exchange between tokens is handled by attention.

## Vector search and retrieval-augmented generation

Cosine similarity is the usual measure of vector similarity. It depends only on the angle between vectors and ignores their length:

$$
\\cos(\\theta) = \\frac{a \\cdot b}{|a||b|}
$$

A smaller angle gives a cosine closer to 1 and a closer semantic match. Euclidean distance is not the default because vector length can carry factors unrelated to meaning, such as text length or emotional intensity; mainstream embedding APIs also return unit vectors, which reduces cosine similarity to a dot product and lowers the computational cost.

At the million-document scale, comparing every vector pair is impractical. Vector databases such as Milvus, pgvector and Chroma index vectors with approximate nearest neighbour (ANN) search and return the top-K closest vectors in milliseconds. This capability supports retrieval-augmented generation (RAG): offline, documents are chunked, embedded and written to the vector store; at query time, the question is embedded, relevant passages are retrieved, and passages plus question are placed in the prompt for the model to answer. RAG addresses three limitations of language models: factual errors or hallucination, knowledge that is stale because of the training cutoff, and the absence of private or real-time data.

Similarity is not the same as factual relevance. The vectors for "cold" and "hot" may lie close together, because vector similarity approximates contextual substitutability rather than logical relation. Embedding models should be selected for language and domain, and Chinese deployments should verify multilingual behaviour and evaluate recall on real queries. Retrieval quality bounds the quality of the generated answer; treating retrieval as a universal solution without evaluation only makes wrong answers faster to retrieve.

## Key points

- Neural networks take numeric input; one-hot encoding suffers from dimensionality and missing semantic distance, and subword tokenization and embeddings address the two problems separately.
- Token count follows from granularity and language and constrains context windows, billing, latency and truncation; measure with the target tokenizer rather than estimating from characters.
- Token embeddings are internal lookup inputs, while text embeddings are independent services for retrieval and clustering, with different training procedures and uses.
- Embeddings do not encode position; order requires positional encoding, and token-to-token information exchange requires attention.
- Vector search combines cosine similarity with approximate nearest neighbour indexes to support RAG, but similarity cannot replace factual judgement and retrieval quality caps answer quality.

## References

- [Hugging Face NLP Course: Byte-Pair Encoding tokenization](https://huggingface.co/learn/nlp-course/chapter6/5)
- [Hugging Face NLP Course: WordPiece tokenization](https://huggingface.co/learn/nlp-course/chapter6/6)
- [OpenAI: Vector embeddings](https://platform.openai.com/docs/guides/embeddings)
- [Sennrich et al., Neural Machine Translation of Rare Words with Subword Units (ACL 2016)](https://arxiv.org/abs/1508.07909)
`;export{e as default};