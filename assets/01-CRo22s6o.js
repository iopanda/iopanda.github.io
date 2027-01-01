var e=`---
title: "AI models: functions learned from data and their system boundaries"
date: 2026-09-02
category: ai-basics
summary: "An AI model is an input-to-output function learned from data; separating it from the algorithm and the weight file clarifies its generalization, probabilistic outputs, and system-level limits."
tags: [ai-models]
keywords: [AI model, foundation model, model weights, generalization, hallucination]
draft: false
---

An AI model is a mathematical function that maps an input such as text, an image, or a recording to a prediction or newly generated content. Unlike an ordinary program, the function is not written line by line; training adjusts its internal parameters until its outputs fit patterns in a large set of examples. Keeping the model distinct from the algorithm and the weight file clarifies both its capabilities and its limits, and it explains why debugging a model means examining data, prompts, sampling settings, and evaluation results rather than reading source code.

## Definition and training signal

Formally, a model can be written as $y = f(x; \\theta)$, where $x$ is the input, $y$ is the output, and $\\theta$ denotes the parameters. Training repeatedly adjusts $\\theta$ so that the output moves closer to the target answer.

Compared with a conventional program, a model differs along four dimensions. Rules are induced from data rather than written by hand. An unseen case produces an error in a program and a plausible interpolation in a model. Internally, readable if/else logic is replaced by a numerical matrix of parameters whose scale ranges from millions to billions. The failure mode changes accordingly, from deterministic logic bugs to probabilistic bias and hallucination. As a result, model behavior is established through experiments and evaluation, not through code inspection.

## Task classes where rules fall short

Image recognition, speech transcription, and machine translation share a structure: people can perform the task but cannot state a complete rule set. Recognizing a cat can use ears, whiskers, posture, and fur, yet a rotation, an occlusion, or a change in lighting invalidates a hand-written rule; translation likewise resists a few hundred rules for "which English sentence sounds natural." Such tasks have abundant examples and no explicit specification, so the solution inverts the problem: supply examples and let the model induce the pattern.

The technical history of AI can be read as three responses to that difficulty. In the rule era, people wrote rules and machines executed them, and the rule set for a complex task never reached closure. In statistical machine learning, people designed features and machines learned a mapping, with expressiveness bounded by feature engineering. Deep learning and foundation models trade compute and data for learned representations. In 2021, Stanford University summarized the latter direction as the foundation model: pretrain a general model on a large corpus, then adapt it to many tasks through prompting, retrieval, or fine-tuning. AI moved from one specialized model per task to one model serving many tasks.

## Models, algorithms, and weights

The three terms are often used interchangeably. An algorithm is a method and a sequence of steps, such as gradient descent or attention; a model is the runnable product of an algorithm combined with parameters, such as GPT-4 or Llama 3; weights are the parameter file saved after training, such as \`llama-3-8b.gguf\`. Saying "I trained with PyTorch" means the algorithm updated the weights, and the resulting artifact is a model.

| Term | Meaning | Example |
|---|---|---|
| Algorithm | Method and steps for solving a problem | gradient descent, attention |
| Model | Algorithm plus parameters, runnable | GPT-4, Llama 3 |
| Weights | Parameter file saved after training | \`llama-3-8b.gguf\` |

## System layering and capability boundaries

What reaches a user is not a model alone but a system assembled from several components. The model handles understanding and generation; the prompt specifies the current task; a knowledge base supplies private information the model never saw; tools query data and call interfaces. Chatbots, search assistants, and agents combine these parts.

\`\`\`
┌─────────────────────────────────────────────┐
│        app (chatbot / search assistant / agent)  │
├──────────┬──────────┬──────────┬────────────┤
│  model    │  prompt   │ knowledge │  tools     │
│ understand│ task spec │ private   │ fetch data │
│ + generate│           │ context   │ call APIs  │
└──────────┴──────────┴──────────┴────────────┘
\`\`\`

This layering also defines where capability comes from and how it is used reliably. Inside the model is the capability; retrieval, tool calls, and agent scaffolding determine whether it is used without failing. Memory, execution, and verification are not performed by the model alone; other system components carry them.

## Output properties and selection criteria

Large models write poetry, code, and translations, yet three structural properties constrain them. Output is probabilistic: the model generates a plausible continuation, not a verified fact. It has no persistent memory; "remembering" within a conversation is temporary state inside the context window. Its competence boundary is fuzzy: there is no built-in switch for "I know" or "I do not know," so fabrication is delivered with the same confidence as a correct answer. Engineering therefore compensates at the system level. Retrieval-augmented generation (RAG) supplies factual grounding, tool calls obtain live data, evaluation constrains quality, and high-stakes cases retain human review.

For a concrete selection decision, four questions should be settled first. What are the inputs and outputs, and how costly is an error, which determines the need for validation and human review? Does the task require domain knowledge, and if so, how do retrieval, tool use, and fine-tuning compare? How are quality, latency, cost, and safety measured, given that a demo that "feels good" is not evidence? Where do data and compliance boundaries lie, including whether inputs contain sensitive information and what the provider's data policy states?

## Key points

- An AI model is an input-to-output function whose parameters are learned from data; training changes parameters, not the algorithm.
- Tasks with many examples and no explicit rule set are the natural domain of learned models.
- A foundation model replaces task-specific training with pretraining followed by adaptation.
- A model is not a system; prompts, knowledge bases, and tools determine what is delivered.
- Probabilistic outputs, no persistent memory, and fuzzy boundaries are structural limits that require system-level compensation.
`;export{e as default};