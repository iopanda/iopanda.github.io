var e=`---
title: 'When AI Became the Productivity, Why Did Humans Become the Bottleneck?'
date: 2026-12-29
category: tech-notes
summary: 'AI now generates code, documents, and test cases faster than humans can review them, so the real task is not making machines perfect but redesigning production and verification workflows—from majority voting to multi-role review—for a new era of productivity.'
tags: [AI, engineering efficiency, review, systems engineering]
keywords: [AI productivity, human review, majority voting, multi-role review, workflow]
draft: false
---

![When AI Became the Productivity, Why Did Humans Become the Bottleneck?](/media/posts/ai-productivity-human-bottleneck/cover.png)

Recently, on LinkedIn and other social media, I have been seeing more and more discussion about AI.

One phenomenon stands out in particular: more and more code is now written by AI, and engineers are gradually shifting from being direct producers of code to serving as definers of requirements, guides of technical direction, and the final gatekeepers of results.

This should be a good thing.

Machine productivity has increased dramatically, freeing humans to focus more of their energy on design, decision-making, and creation. But a problem has emerged along with it: AI generates content so fast that humans can no longer keep up with reviewing it.

Code can be generated in minutes, test cases can be produced in batches, and technical documents can be finished in an instant. Yet all of these still need humans to check, confirm, and approve them.

And so a somewhat absurd situation has emerged:

The machines are already running fast, but we still expect humans to follow behind at the old pace.

If in the past it was human productivity that limited the machines, now it seems the machines' productivity has come to limit humans in turn.

Thinking about this carefully, the problem is actually not limited to code review. In any workflow where both humans and AI are present and the final step still depends on human confirmation, that step can become a new bottleneck.

So how should this problem be solved?

## 1. We Have Actually Been Through a Similar Problem Before

This reminds me of something from long ago.

When I was in elementary school, my mother's workplace bought several computers to handle daily paperwork.

But the way those computers were actually used looks rather interesting today.

The leader's secretary would first write documents by hand on paper, in thick stacks, and then hand them to a dedicated typist. The typist would type these handwritten documents character by character into the computer, format and print them, and finally return the printed documents to the secretary for proofreading and correction.

If problems were found, the documents would be revised and printed again, then handed back.

The whole process might take several rounds.

Although computers were already available, and although repetitive content could be completed quickly with copy and paste, a document could still take several days to go from its first draft to a correct final version ready for mass printing.

The reason was simple: throughout the production process, drafting and reviewing still depended entirely on humans.

Computers only replaced the typing and typesetting work; they did not change the core structure of the entire process.

And so a very interesting question arises:

When one step on an assembly line achieves an order-of-magnitude efficiency gain through technological progress while the remaining steps keep their old way of working, how much does the efficiency of the whole line actually improve?

The answer is probably far less than we imagine.

This is in fact a classic systems engineering problem.

An improvement in local efficiency does not equal an improvement in overall efficiency. The throughput of a system is often constrained by its slowest step.

If production speed increases tenfold while review speed does not change at all, then the final delivery capacity may still be determined by review speed.

We can even understand this phenomenon as a new kind of technical debt: the machines have entered a new era of production, but organizational processes remain stuck in the old one.

![Pipeline bottleneck: production speeds up tenfold, but throughput is still determined by the slowest review step](/media/posts/ai-productivity-human-bottleneck/diagrams/01-bottleneck.png)

## 2. How Did We Once Solve This Problem?

Later, computer software gradually began to take on more of the work that humans used to do.

Take word processing as an example: software such as Word progressively added spell check, grammar suggestions, and automatic correction. Various editors also began to offer increasingly capable content-checking features.

Today, when we type text in most software, if there is a spelling mistake or grammar problem, the system usually marks it in red as a reminder.

This looks like an ordinary feature, but behind it lies a very important logic of technological evolution:

When the production efficiency of one step improves, we should not simply ask the next step to work overtime to catch up; we should consider whether technology can be used to redesign the next step.

Spelling mistakes that once required humans to check character by character can now be identified automatically by programs.

Typesetting that once required repeated manual adjustment can now be done automatically through rules and templates.

Machines have not only replaced production; they have also begun to take on part of the work of quality control.

But does this mean the problem has been completely solved?

Of course not.

Because spell check can catch typos, but it cannot guarantee that a passage truly expresses what the author intends to say.

Grammar check can identify sentences that violate language rules, but it cannot judge whether a passage is reasonable in a specific context.

We can still write text that is grammatically perfect and uses words correctly, yet fails to convey its meaning from beginning to end.

This precisely illustrates a point:

Technology can solve one class of problems, but it cannot automatically solve all problems. We need to continually redefine the problem and keep looking for better solutions.

This is also, I believe, the starting point we should return to when discussing AI review today.

## 3. Why Do We Always Want Machines to Be 100% Correct?

Back to today's AI.

We often hear questions like these:

What if AI-generated code contains bugs?

What if AI-generated documents do not conform to standards?

What if AI-written test cases do not cover everything?

What if AI's conclusions are wrong?

These questions are all valid, of course.

But I think there is a very common cognitive trap here: people always want to prove that a machine can be absolutely correct before using it.

The question is, can we ourselves really be absolutely correct?

How do you ensure that the requirements document you write is 100% unambiguous?

How do you ensure that the test cases you write by hand cover every possible branch?

How do you ensure that when you review a piece of code, you do not miss a single potential problem?

By relying on experience?

Experience is important, of course, but experience itself is not a guarantee of correctness.

Humans also make mistakes, also miss things, and are also affected by cognitive bias, attention, and work fatigue.

Moreover, human errors often have an even more troublesome characteristic: we easily become overconfident in our own judgments.

A person may be quite certain that they have carefully checked a document, but that does not mean the document contains no errors.

Therefore, when discussing AI reliability, I think we first need to establish a rational baseline for comparison.

We should not only ask:

Can AI be 100% correct?

Instead, we should ask:

Under the same constraints of cost, time, and resources, can AI do better than humans?

These are two completely different questions.

The former pursues an absolute standard that barely exists; the latter focuses on genuinely meaningful engineering metrics.

If a human review process has an accuracy of 95% and takes two hours, while an AI review system can achieve 98% accuracy in a few minutes at lower cost, then even if it still makes errors, it clearly has very real value.

We still need to handle the remaining 2%, of course, but that should not be a reason to reject the first 98% of capability.

The point has never been whether we can make machines error-free, but how we can make machines perform better than humans.

## 4. Understanding AI Reliability Anew from a Probabilistic Perspective

About three years ago, when GPT-3.5 had just appeared, I once discussed a question with a colleague.

At the time, I put forward a view:

If a machine's probability of answering a question correctly can exceed 50%, then mathematically, as long as we repeat enough times, there is a chance for the correct answer to emerge from multiple responses.

Looking back today, this line of thinking can actually be explained using probability theory and the idea of ensemble learning.

Suppose we have a system whose single response to a question is correct with probability p, and each response is independent of the others.

When p > 0.5, if we let it answer independently multiple times and decide the final result by majority vote, then as the number of responses increases, the probability that the final result is correct gradually approaches 100%.

For example, suppose a system's single judgment is correct 70% of the time.

If we let it judge independently 5 times and use majority voting, then the probability that the final judgment is correct is about 83.7%.

If we increase this to 11 times, the probability rises to about 92.2%.

![Majority voting: with a 70% single-response accuracy, the more independent judgments, the closer the final accuracy gets to 100%](/media/posts/ai-productivity-human-bottleneck/diagrams/02-majority-vote.png)

The mathematical foundation behind this is the law of large numbers, along with the idea from ensemble learning of improving overall judgment by combining multiple weak predictors.

Of course, there is a very important precondition here: the judgments must be sufficiently independent.

If we merely have the same model mechanically repeat its output in the same context, it will most likely repeat the same error. Such repetition cannot truly deliver an improvement in reliability.

Therefore, in actual engineering we also need to introduce different prompting strategies, different evaluation dimensions, independent verification processes, and even cross-checks between different models.

But this example at least illustrates one thing:

The fact that a machine's single output is unreliable does not mean that the entire system involving the machine is unreliable.

We should not fixate only on the accuracy of a single output; instead, we should study how to design systems so that multiple judgments, different perspectives, and verification mechanisms work together.

And today's AI—how much more than a simple 50% is its single-shot capability?

We already have quite powerful capabilities in language understanding, code generation, logical analysis, and tool use. Rather than endlessly arguing about whether it is reliable, we should seriously study how to combine these capabilities to build more reliable working systems.

## 5. What Really Needs Upgrading Is Not AI, but the Entire Workflow

So what should be done specifically?

I believe different fields need different solutions, but there is one common principle:

Do not treat AI as a tool that is only responsible for production while humans must always check every item one by one. AI should participate in production, verification, error correction, and improvement at the same time.

Take content review as an example.

In the past, we might have had AI generate a document and then had humans check it word by word.

Now we can try to build a multi-role review process:

* One role is responsible for generating content.
* One role is responsible for checking facts and data.
* One role is responsible for checking compliance with business standards.
* One role looks for logical gaps from an opposing perspective.
* One role is responsible for consolidating issues and asking the generator to fix them.
* Finally, through explicit evaluation criteria, the revised result is verified again.

![Multi-role review loop: generate, check, oppose, consolidate and fix, re-verify](/media/posts/ai-productivity-human-bottleneck/diagrams/03-review-loop.png)

The key here is not simply letting several AIs chat with one another, but establishing a review mechanism with clear evaluation dimensions, verifiable evidence, and a closed correction loop.

Similar ideas can also be applied to software testing.

For example:

First, optimize in small steps.

Do not try to have AI generate a perfect testing system all at once. Instead, first have it generate test cases for one well-defined feature, then discover gaps from actual execution results and gradually expand the scope of testing.

Second, introduce adversarial mechanisms.

Let one AI be responsible for generating tests, while another AI specifically searches for boundary conditions that the tests fail to cover, or even tries to construct inputs that can break the existing tests.

Third, use automated verification.

Through static analysis, unit testing, integration testing, property-based testing, fuzzing, and other means, let machines verify machine-generated results at multiple layers.

Fourth, establish a feedback loop.

Feed problems discovered during actual operation back into the generation stage, so that the system can continuously improve based on failure cases.

It should be noted that these methods cannot guarantee absolute correctness, nor does simply putting several AI roles together automatically produce reliability.

Their real value lies in gradually transforming quality control, which was originally highly dependent on human experience, into a repeatable, quantifiable, and verifiable engineering process.

Humans of course still need to be involved.

But the human role should gradually shift from checking every single piece of output to designing evaluation criteria, defining risk boundaries, handling exceptional situations, and continuously improving the entire system.

This is the work humans should take on after productivity has been upgraded.

## 6. Do Not Miss Technological Progress Because You Are Pursuing Perfection

Having said that, I would also like to talk about myself.

I once fell into a state of thinking too much and doing too little.

Whenever I came up with a plan, I would always keep considering the problems it might have.

Is this plan rigorous enough?

Have all boundary conditions been taken into account?

What if some special situation occurs?

Is there a better way to implement it?

I always felt the plan was not perfect enough, so I hesitated and did not have enough confidence to promote it.

But later I gradually realized that this is actually a very inefficient way of thinking.

In the real world, how many perfect things are there?

If there really were a method that could achieve 100% accuracy in every scenario, then the value it brought would probably not just be efficiency gains in some small industry—it would be enough to change the whole world.

We cannot deny the value a technology has already created just because it still has flaws.

Still less can we refuse to start optimizing just because we have not yet found a perfect solution.

Engineering itself is a process of continuous iteration.

First build a system that works, then discover problems through actual operation, optimize it with data and feedback, and finally improve the system's reliability step by step.

This is far more valuable than repeatedly reasoning on paper about a perfect plan that can never be implemented.

Of course, this does not mean risks can be ignored.

In high-risk areas such as healthcare, finance, aviation, and infrastructure, the cost of errors can be extremely high, and corresponding safety boundaries, verification mechanisms, and human authorization must be put in place.

But even so, we should still think about how to use technology to reduce risk, rather than simply handing all the work back to humans.

Rationally accepting imperfection and then using engineering means to continuously approach better results—this is the true way of technological progress.

## 7. Do You Want to Keep Making Saddles, or Start Making Tires?

Finally, I would like to end this article with a historical scene from the early days of the automobile.

More than a hundred years ago, cars began to gradually enter people's lives.

Cars back then were far less mature than they are today.

The engines were noisy, the speed was limited, and reliability was low. Many country roads had originally been designed for horse-drawn carriages, with rough, muddy surfaces. Driving an early car on such roads was not a pleasant experience.

If you compared it with the refined, elegant aristocratic carriages of the time, with their velvet seats, the car did indeed look rather crude, even somewhat clumsy.

But history did not stop at that comparison.

The spread of cars drove road construction, and new road materials, traffic rules, maintenance systems, fueling facilities, and the automobile manufacturing industry gradually developed.

Roads began to adapt to cars, rather than requiring cars to adapt forever to the old roads.

According to the Smithsonian National Museum of American History, in the early 20th century, as the number of cars and trucks increased, road construction in the United States began to accelerate. After 1916, federal laws and public funding further promoted road construction. A road system originally built for horse-drawn carriages and other modes of transport also gradually transformed for the automobile age.

This is particularly worth pondering.

When the car first appeared, it was not a mature product superior to the horse-drawn carriage in every respect.

But it opened up an entirely new way of producing and traveling. Society then began to rebuild its infrastructure around this new mode.

If people at the time had focused only on cars being too noisy, roads not being flat enough, and maintenance costs being too high, and had been unwilling to invest resources in improving the supporting facilities, the pace at which the automobile industry matured would probably have been greatly affected.

A technological revolution is never just a new tool replacing an old tool.

It often means the reconstruction of an entire ecosystem.

The same is true of AI today.

When AI can already generate large amounts of code, documents, test cases, and design proposals in a short time, what we really need to think about may no longer be how to make humans review this content faster.

Instead, it is how to redesign the entire system of production, verification, delivery, and feedback.

We need new review mechanisms, new testing systems, new quality evaluation standards, and even a redefinition of how a team works and how it is organized.

These things will not happen automatically because AI has appeared.

They require people who truly understand the industry, understand the business, understand the technology, and are willing to get their hands dirty solving problems that do not look perfect.

This also means that the opportunities of the new era may not belong only to those who are best at using AI.

They also belong to those who can identify bottlenecks in traditional workflows and have the ability to use new technology to redesign those workflows.

So, let me leave you with one final question:

Now that the automobile has appeared, are you going to keep researching how to make saddles more refined, or start researching how to make better car tires?

Technological progress will not wait for everyone to get ready.

And when the whole world begins to rebuild its infrastructure around a new kind of productivity, what is truly worth worrying about may not be that the new technology is not yet perfect, but that we are still using the standards of the old era to measure the possibilities of a new era.
`;export{e as default};