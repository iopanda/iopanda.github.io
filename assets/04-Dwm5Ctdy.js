var e=`---
title: "Structure, training, and representation in neural networks"
date: 2026-09-02
category: ai-basics
summary: From the weighted sum and activation of a single neuron to why nonlinearity is required, how forward and backward propagation train parameters, and how layered representations fail out of distribution.
tags: [ai-models]
keywords: [neural network, backpropagation, activation function, universal approximation, representation learning, distribution shift]
draft: false
---

The previous chapter set out the general framework by which a model learns regularities from data; this chapter answers what structure performs the learning. The answer is the neural network: many simple units connected in layers, together forming a differentiable function $y=f(x;\\theta)$. The structure traces to the formal neuron of McCulloch and Pitts in 1943, Rosenblatt's perceptron in 1958, and the popularization of backpropagation by Rumelhart, Hinton and Williams in 1986, which made multilayer trainable networks practical. A neural network is inspired by the brain but is not a simulation of it, and backpropagation has no counterpart in biological nervous systems.

## A single neuron: weighted sum and activation

A neuron performs two steps: a weighted sum of its inputs plus a bias, then a nonlinear activation:

$$
z=\\sum_{i=1}^{n} w_i x_i + b,\\qquad a=\\sigma(z)
$$

The weights $w_i$ express the importance of each input and the bias $b$ shifts the activation threshold; both are parameters adjusted during training. Without an activation function every layer reduces to the linear map $Wx+b$, and a composition of linear maps is still linear, so any number of such layers is equivalent to one. Nonlinearity lets the network fit curved decision boundaries and is the precondition for depth to add capability.

Hornik, Stinchcombe and White proved in 1989 that a single-hidden-layer feedforward network of sufficient width with an appropriate activation can approximate any continuous function to arbitrary accuracy on a compact set. Two limits matter: the width required may grow quickly with complexity, and the theorem guarantees that a network exists, not that gradient training will find it. Depth produces complex functions with far fewer parameters, which is the main practical reason multilayer networks outperform single-hidden-layer ones.

## From engineered features to end-to-end learning

Traditional machine learning leaves feature engineering to people: images become SIFT descriptors and text becomes a bag of words before a linear model sees them. Three limits follow. Feature quality designed by hand sets the model's ceiling; linear models struggle with the nonlinear regularities in images, speech and language; and separate training of extractor and classifier prevents errors from propagating through the pipeline.

A neural network places input, features and prediction in one pipeline trained end to end with a single loss. Convolution, recurrence and attention change how layers connect, but the common base remains stacked neurons trained by gradients. The choice of type follows the data: images suit convolution, sequences suit recurrence or attention.

## Forward propagation and backpropagation

Forward propagation sends the input through the layers, each applying a weighted sum and an activation, until the output layer produces a prediction. The output layer is chosen by task: regression outputs a value directly, binary classification applies a sigmoid to the range 0 to 1, and multiclass classification applies softmax to produce class probabilities. Training begins by computing a prediction and a loss this way, and inference repeats the same process.

Backpropagation applies the chain rule from the output layer backward to compute the derivative of the loss with respect to every parameter. A training iteration has four steps: forward pass for the loss, backward pass for gradients, an optimizer step along the negative gradient, and repetition until the loss converges. Numerical differentiation by perturbing each parameter would take $N$ forward passes for $N$ parameters; backpropagation computes all gradients in one forward and one backward pass, and this efficiency is what makes large-scale training possible.

Conceptually, backpropagation solves credit assignment: which parameters are responsible for an output error and in what proportion. The gradient of a weight in one layer depends on gradients above it, and the chain rule expresses that dependence as a product. If an activation saturates or its derivative approaches zero over most inputs, the repeated product makes gradients decay with depth, the vanishing gradient problem. ReLU and GELU preserve gradient on the positive side and mitigate it.

## Activation and loss functions

| Function | Form | Main property |
|---|---|---|
| Sigmoid | $\\sigma(x)=1/(1+e^{-x})$ | output readable as a probability; saturation at both ends causes vanishing gradients |
| ReLU | $\\max(0,x)$ | cheap, gradient 1 on the positive side; negative outputs can stop a unit updating |
| GELU | $x\\Phi(x)$ | smooth weighting by input magnitude, stable training, common in current Transformers |

Early Transformers used ReLU in the feedforward layer; later models such as BERT and the GPT series commonly use GELU or its approximation. Activation choice interacts with depth, initialization and the training objective, and no single option is optimal for every architecture.

The loss function defines what is optimized. Classification usually uses cross-entropy, which measures the gap between predicted and true distributions and matches softmax output; regression uses mean squared error, which penalizes large deviations more heavily and is differentiable everywhere. The loss must match the output layer, and using mean squared error for classification weakens the training signal. Gradient descent updates parameters as in the previous chapter, with the learning rate setting the step and the batch size trading gradient variance against hardware utilization.

## Layered representations and out-of-distribution failure

What the layers learn is not meaningless intermediate quantities but a hierarchy from concrete to abstract features. Each layer combines the output of the previous one into a higher-level representation, which is representation learning. In text, shallower layers capture local patterns and morphology, middle layers syntax and roles, and deeper layers semantics and reference; in images, shallow layers detect edges, middle layers textures and parts, deep layers whole objects. Backpropagation pushes each layer toward the most useful compression for the next, and because images and language are themselves hierarchical, the network abstracts step by step.

A neural network learns only regularities within the training distribution. On out-of-distribution input it has no mechanism for saying "I do not know" and returns an answer with confidence. Manifestations include oversensitivity to bias in training data, errors induced by adversarial examples with small perturbations, and hallucination in generation. Engineering needs out-of-distribution evaluation, output validation, confidence thresholds and human review; where facts matter, retrieval augmentation supplies sources more reliable than model parameters alone.

## Key points

- The weighted sum provides a linear transform and nonlinear activation gives multilayer networks more expressive power than a single layer.
- The universal approximation theorem guarantees existence, not that small-sample training will find the network, and it gives no guarantee on width or data.
- Backpropagation computes all parameter gradients in one pass via the chain rule and is what makes large-scale training feasible.
- Activation choice affects gradient flow, and current Transformers mostly use ReLU or GELU.
- Representation learning lets the network discover feature hierarchies, at the cost of unreliable judgement on out-of-distribution input.
`;export{e as default};