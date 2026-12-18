var e=`---
title: Model architecture families and selection criteria
date: 2026-09-02
category: ai-basics
summary: Model architectures encode structural priors through convolution, recurrence, attention and sparse routing, setting capability limits, memory use and inference cost.
tags: [model-architectures]
keywords: [convolutional neural network, recurrent neural network, diffusion model, mixture of experts, multimodal learning]
draft: false
---

The same training objective placed on a different structure can differ by an order of magnitude in capability and cost. Model architecture describes the computational path data follows inside the model: how layers stack, whether tokens exchange information through convolution windows, recurrent states or attention, how the feed-forward part is organized, and how many parameters each input actually activates. It approximates an engineer's prior about the data and jointly determines capability limits, memory occupancy and inference cost.

## Architecture as a structural prior

Different data forms carry intrinsic structure. Writing known structure into the model is more efficient than asking it to rediscover that structure from data, which has been a central lesson of deep learning. Convolution matches the local correlation and translation invariance of images, recurrence matches temporal dependence, attention matches long-range dependence in text, and the diffusion process matches the generation of continuous high-dimensional data.

Organized by information flow, the main architectures look like this:

\`\`\`
Architecture families
├─ CNN ───────────── pixel grid: sliding kernels (local) ──── image understanding
├─ RNN / LSTM ────── time series: hidden state, serial ────── early sequence tasks, forecasting
├─ Transformer ───── any sequence: attention, all-to-all ──── text and multimodal backbone
│   ├─ Encoder-only ────── bidirectional read (BERT) → understanding, retrieval
│   ├─ Decoder-only ────── causal write (GPT) → generation, the modern LLM default
│   ├─ Encoder-Decoder ─── read then write (T5) → translation, summarization
│   ├─ + MoE sparsity ──── expert routing (Mixtral, DeepSeek-V3) → large capacity, low cost
│   └─ + vision/audio encoder ── multimodal fusion (LLaVA, GPT-4o) → image-text understanding
└─ Diffusion ──────── noise → data: iterative denoising ───── image, video, audio generation
\`\`\`

CNN and RNN are classic families outside the Transformer. Mixture of experts and multimodality are modifications layered onto the Transformer rather than separate families, which is why current model cards routinely mention Transformer.

No architecture is universal. Images can be processed with all-to-all attention (ViT), but learning locality then requires more data; text can be processed with sliding convolution, but long-range dependencies require very deep stacks. The value of architecture is that it supplies known structure to the model for free and lowers learning cost. Three practical conditions also shape architecture evolution: parallelism and compute pushed serial recurrent networks out of the mainstream; capacity and cost require a balance between parameter count and inference spending; and ecosystem support means only mainstream structures receive maturing training, quantization and deployment tools.

## The five architecture families

| Family | Core mechanism | Problem solved | Examples | Typical use |
|---|---|---|---|---|
| CNN | sliding kernels, local connectivity, weight sharing | local structure and translation invariance | AlexNet, ResNet | classification, detection, OCR |
| RNN/LSTM | hidden state passed token by token | temporal dependence in variable-length sequences | LSTM, GRU | early translation and speech; now forecasting |
| Transformer | attention links any two positions | long-range dependence and parallel training | GPT, BERT, T5 | text and multimodal backbone |
| Diffusion | forward noise addition, learned reverse denoising | stable generation of high-dimensional continuous data | DDPM, Stable Diffusion | text-to-image, video, audio |
| MoE | feed-forward networks replicated as experts, router selects | large capacity with low per-token compute | Mixtral, DeepSeek-V3 | very large language models |

A convolutional network slides learnable kernels across the pixel grid and reuses one set of weights over the whole image, assuming that neighbouring pixels relate and that moving an object does not change its class. AlexNet brought deep learning into the mainstream in 2012, and ResNet made networks of more than a hundred layers trainable in 2015 through residual connections. Vision still uses CNN and ViT side by side: CNNs cost less compute and suit mobile devices, while ViT showed that pure attention works on images but depends more on data scale.

A recurrent network compresses a sequence into a hidden state and passes it forward one token at a time. LSTM used gates to mitigate vanishing gradients and long served as the workhorse for translation and speech. Its structural bottleneck is serial execution: step $t$ depends on steps $1$ through $t-1$, so GPU utilization remains low. Text tasks are now almost entirely handled by Transformers; recurrent structures persist in financial time series and streaming signals, and evolve through linear-attention and state-space models such as RWKV and Mamba.

Diffusion involves two processes. The forward process adds Gaussian noise under a fixed rule until the data becomes pure noise; the reverse process trains a network to denoise step by step. Modelling image distributions directly is very difficult, and generative adversarial training is notoriously unstable. Diffusion discretizes noise addition and denoising into a thousand time steps during training, where each step has a simple, well-defined target and optimization is more stable; at sampling time, accelerated samplers such as DDIM reduce the number of steps to a few dozen. Stable Diffusion moved denoising into the latent space of a VAE, used a U-Net backbone and injected text conditions through cross-attention, which substantially lowered compute. A basic contrast follows: images are continuous and high-dimensional, so diffusion fits; language consists of discrete tokens, so autoregressive decoding fits better. This is a major reason large language models are predominantly decoder-only.

## Three information-flow patterns

The original Transformer contains an encoder and a decoder. Which part is retained and how the two are combined yields three architectures, and the essential difference is which positions attention can see.

| Dimension | Encoder-only | Decoder-only | Encoder-Decoder |
|---|---|---|---|
| Attention direction | bidirectional | unidirectional, left only | bidirectional input, unidirectional output |
| Role | read | write | read then write |
| Pretraining objective | masked language modeling | causal language modeling | denoising autoencoding, text-to-text |
| Examples | BERT, RoBERTa | GPT, Llama, Qwen, DeepSeek | original Transformer, T5, BART |
| Strengths | classification, retrieval, extraction | dialogue, writing, code, agents | translation, summarization, speech |

Three reasons make decoder-only the default. Generation is the primary product form and must be causal, so this structure is the direct implementation. One set of weights both generates and understands, because classification can be rewritten as question answering, which unifies the interface. Serving maintains a single KV cache and does not separate encoding from decoding. Encoder-only models remain the main source of embeddings and retrieval, and most embedding models in vector databases come from this family. Encoder-decoder models retain an advantage when inputs are long and the required transformation is structural, which is why T5 remains in wide use.

Selection can follow the input-output shape: use encoder-only when the output is an understanding result, decoder-only when the output is generated content, and encoder-decoder when both sides are long text and a transformation is required. In the current API ecosystem, decoder-only models cover the latter two needs, but the distinction remains useful when deploying small models locally.

## Dense models and sparse mixture of experts

In a conventional Transformer, the feed-forward network of each layer is a single block and every token passes through all of it; this is a dense model. A mixture of experts (MoE) replicates each feed-forward network into $N$ experts with identical structure and adds a router. The router scores experts from the current token representation, computes only the top-k highest-scoring experts, and combines their outputs by routing weights.

The motivation is to separate two costs. Capability grows roughly with total parameters, which represent knowledge capacity, while inference cost grows with activated parameters, those actually computed per token. Dense models bind the two: 70B-level capability requires 70B-level compute. MoE decouples total and activated parameters, bringing knowledge capacity close to a large model while keeping per-token compute close to a small one.

Key components are the router, the expert set and load balancing. The router is a small linear layer that outputs a distribution over $N$ experts for each token and takes the top-k. The ratio of total to activated parameters reflects sparsity: Mixtral 8x7B has 46.7B total and 12.9B activated parameters, with eight experts per layer and top-2 routing; DeepSeek-V3 has 671B total and about 37B activated parameters, with 256 routed experts and one shared expert per layer, where each token activates eight routed experts and the shared expert always participates. Load balancing is the main difficulty: if all tokens concentrate on a few experts, the rest idle and hardware utilization falls sharply. The classic remedy adds an auxiliary load-balancing loss to the objective; DeepSeek-V3 adopts an auxiliary-loss-free strategy with a dynamic bias per expert. Expert parallelism distributes experts across GPUs with all-to-all communication and is common in very large MoE training.

MoE trades higher memory occupancy for lower per-token compute and latency, and it has a cost advantage only when total parameters and concurrency are both high. For small models, low concurrency and edge devices, dense models are easier to deploy. Dense models such as Llama and MoE models such as Mixtral coexist in the open-source community for this reason.

## Paths to multimodal fusion

Multimodal models process text and images together. Because a Transformer consumes tokens, the central question is how to convert an image into tokens the model can read and place those tokens in the same representation space as text.

The alignment route represented by LLaVA has three steps. A vision encoder uses ViT to split an image into 16×16 patches and encode them as vectors, typically reusing a CLIP-pretrained ViT-L/14. A projection layer, linear or a small MLP, maps visual vectors into the dimensionality of text embeddings. Fusion concatenates aligned visual vectors with text tokens and feeds them to a decoder-only language model. Training proceeds in two stages: freeze the encoder for feature-alignment pretraining, then instruction-tune the full model.

The other route is native multimodality, which tokenizes image patches and audio frames into a shared vocabulary from pretraining onward and learns one Transformer end to end; GPT-4o and Gemini belong to this route. In 2021, CLIP used four hundred million image-text pairs for contrastive learning, pulling matched pairs closer and pushing mismatched pairs apart, and its visual representation became the foundation of the alignment route.

One engineering point deserves attention: patch count grows with the square of resolution. A 512×512 image produces roughly a thousand visual tokens, directly increasing compute and KV cache use. In multimodal inference, cost is often determined by images rather than text.

## Selection criteria and model-card fields

Selection should consider four dimensions: task form, information-flow direction, capacity and cost budget, and ecosystem support. Text classification, extraction and semantic retrieval suit encoder-only models because bidirectional representations aid understanding and retrieval requires high-quality vectors. Dialogue, writing, code and agents suit decoder-only models with the most complete ecosystem. Translation and long-document summarization suit encoder-decoder models. Image question answering and document parsing use multimodal structures. Text-to-image uses diffusion. Non-generative vision such as classification and detection can use CNN or ViT, which are small and low-latency. With a limited budget and a need for larger capacity, decoder-only plus MoE can reduce activated parameters and unit inference cost.

For a new model, read four model-card fields first: \`architectures\` identifies the architecture type, for example \`LlamaForCausalLM\` indicates decoder-only; total and activated parameters indicate whether MoE is used; context length and tokenizer determine the input length that fits; precision and quantization format determine local deployment feasibility. These four fields support accounting for capability, memory, unit price and latency together.
`;export{e as default};