var e=`---
title: "Machine learning fundamentals: paradigms, generalization, and optimization"
date: 2026-09-02
category: ai-basics
summary: The three learning paradigms, the train-validation-test split, overfitting, gradient descent, and how data quality bounds what a model can learn.
tags: [ml-basics]
keywords: [supervised learning, unsupervised learning, reinforcement learning, overfitting, gradient descent, self-supervised learning]
draft: false
---

Machine learning studies how a computer can induce regularities from data instead of following rules written one by one. Tom Mitchell's classic definition states that a program learns from experience $E$ with respect to task $T$ and performance measure $P$ when its performance on $T$, measured by $P$, improves with $E$. The definition constrains learning to a measurable improvement and sets the frame for training and evaluation.

## Definition and problem setup

Against the function form $y=f(x;\\theta)$ from the previous chapter, ordinary programming has a person supply $f$, while machine learning supplies many $(x,y)$ samples and lets an algorithm adjust $\\theta$ so that $f$ gives sensible output for unseen $x$. A complete task has four parts: data supplies experience, the model defines the hypothesis space, a loss function measures the current error, and an optimization algorithm reduces that error. The three terms form a hierarchy: artificial intelligence is the broad goal of machines showing intelligent behavior, machine learning is the method that achieves it from data, and deep learning is the technique that performs the learning with multilayer neural networks. Large language models belong to deep learning, and this chapter covers the foundation they share.

## Three learning paradigms

By the information in a sample and the source of feedback, machine learning divides into three paradigms. Before choosing one, two questions matter: does the data carry labels, and is the problem a single prediction or a sequence of decisions?

| Paradigm | Data | Central question | Typical tasks |
|---|---|---|---|
| Supervised | labelled $(x,y)$ | class or value prediction | spam filtering, house prices, image recognition |
| Unsupervised | unlabelled $x$ | structure discovery | customer segments, anomaly detection, dimensionality reduction |
| Reinforcement | no labels, reward only | long-run return of action sequences | game agents, robot control, decision planning |

Supervised learning comes with labels attached, and the model learns a mapping from input to label. Classification produces discrete classes and regression produces continuous values, which covers most enterprise prediction work. Label quality sets the performance ceiling, and wrong labels enter the learning signal. Class imbalance needs resampling or weighted losses.

Unsupervised learning has no labels and relies on similarity to find structure. Labelling is expensive while the internet holds large amounts of unlabelled data, so letting a model examine the structure first can reduce the labelling requirement. Clustering, anomaly detection and dimensionality reduction fall here. A clustering has no ground truth to compare against, so internal metrics or business judgement decide its quality.

Reinforcement learning receives reward rather than labels. An agent acts in an environment, the environment returns a reward, and the agent learns a policy from state to action that maximizes cumulative reward over time. Sequential decision problems lack labelled optimal actions and cannot be solved by a single prediction. The samples are sequences rather than independent points, and the hard parts are sparse reward and the exploration-exploitation trade-off. Reinforcement learning from human feedback (RLHF) in large-model post-training follows the same framework.

## Training, validation and test sets

A dataset is split by purpose into three parts. The training set updates parameters, the validation set selects hyperparameters and models, and the test set is used once for final evaluation after the model is frozen. Good performance on training data is a consequence of fitting; what needs to be estimated is performance on unseen data. If tuning consults test scores, the hyperparameters fit the test set indirectly and the reported result is too high. A common split is 60/20/20, and small datasets can use k-fold cross-validation with rotating validation folds.

The discipline is that the test set takes part in no decision before the model is frozen, including inspection of its distribution. Time series must be split in chronological order so that future information does not predict the past.

## Underfitting, overfitting and generalization

Underfitting means insufficient capacity, with high error even on the training set. Overfitting means excessive capacity that fits noise and individual cases, giving low training error and rising validation error. The training and validation curves provide the first diagnosis: both high indicates underfitting, while falling training error with rising validation error indicates overfitting.

| Lever | Against underfitting | Against overfitting |
|---|---|---|
| More data | broader feature coverage | noise dilution |
| Model capacity | increase capacity | decrease capacity |
| Regularization | — | L1, L2 and dropout |
| Early stopping | — | stop when validation stops improving |
| Data augmentation | more samples | more sample diversity |

Generalization is the ability to retain performance on new samples from the same distribution. More data dilutes noise, lower capacity or L1, L2 and dropout restrict dependence on training details, early stopping ends training by validation performance, and augmentation expands sample coverage.

## Loss functions and gradient descent

A loss function measures the gap between model output and target and is the only quantity optimized during training. Gradient descent updates parameters against the gradient:

$$
\\theta \\leftarrow \\theta - \\eta \\nabla_\\theta L(\\theta)
$$

Here $\\eta$ is the learning rate, which sets the step size. A large rate can overshoot the minimum, causing oscillation or divergence; a small rate converges slowly. Adaptive optimizers such as Adam adjust the step per parameter from gradient history and are widely used in practice.

The choice of loss defines what is optimized. Classification usually uses cross-entropy, while regression uses mean squared error. Cross-entropy acts directly on probability judgements, and mean squared error penalizes large deviations more heavily. The loss must match the properties of the output layer, otherwise the optimization signal misaligns with the task.

Early textbooks stress the risk of local minima in high-dimensional non-convex optimization. Later analysis shows that saddle points are far more common than poor local minima in high-dimensional networks, and that many local minima have loss close to the global optimum. Initialization, batch size and optimizer still affect the convergence path and final quality, but the main cause is not a model trapped in a shallow valley.

## Data quality and self-supervised pretraining

Data sets the ceiling on what a model can learn, and the algorithm determines how close it gets: garbage in, garbage out. Data defects do not raise errors the way code defects do. The model learns mislabelled, duplicated or stale samples, leakage and bias as regularities, and expresses them unpredictably in production.

Leakage means the training set contains information unavailable at prediction time, such as predicting today's default from a "repaid today" field, or splitting before deduplication so one entity appears in both training and test sets. Offline metrics come out high and the model fails online. Bias comes from imbalance in historical data; a screening model trained on past hiring records inherits existing preferences. Large-model pretraining uses no human labels and instead predicts the next token from the text itself, which is self-supervised learning. The task produces nearly unlimited training signal at zero labelling cost and lets a model learn language regularities over a large corpus. After pretraining, a small labelled set supports supervised fine-tuning and RLHF alignment, producing the conversational models used in practice.
`;export{e as default};