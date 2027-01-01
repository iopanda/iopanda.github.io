var e=`---
title: "2027: Stay Curious, Keep Creating"
date: 2027-01-01
category: musings
summary: "The first post of the new year opens up five curated skills: two to help newcomers get through the AI-era learning curve faster, and three to help me go deep into each new field I study."
tags: [skills, open source, AI agents, new year]
keywords: [agent skills, open source, design principles, project goals, empirical research]
draft: false
---

![2027: Stay Curious, Keep Creating](/media/posts/open-sourcing-my-skills-2027/cover.png)

First of all, let me wish everyone a Happy New Year.

Wishing you all a very Happy New Year 2027!

With the new year, I'm preparing to try some new things.

This year, I plan to gradually open-source a series of Skills that I have organized and built.

![Five skills: two playbooks for getting things done, three foundations for making decisions](/media/posts/open-sourcing-my-skills-2027/diagrams/01-skills-map.png)

Why do this? Roughly two reasons.

First, I hope to help more people get through the "novice phase" of the AI era faster.

AI's impact on newcomers to an industry may be far greater than its impact on seasoned practitioners. Things that used to take a great deal of time to accumulate experience, get familiar with tools, and understand workflows can now, with the help of AI, be done at lower cost.

But lower barriers to tools do not mean that knowledge itself no longer matters.

Through the Skills I've put together, I hope to preserve some proven methods, experience, and workflows, so that people just entering a field can get up to speed faster and take fewer detours.

That frees up time from repeated trial and error for things more worth investing in: understanding the industry, accumulating experience, and building your own judgment.

Second, I hope this helps me truly go deep into more industries.

This year, I've set a goal for myself: to engage with and learn from as many different fields as possible.

But I've also come to realize that simply reading materials, taking notes, and then turning what I've learned into articles remains somewhat superficial.

The real value of knowledge lies not only in being able to restate it, but in whether it can be turned into something actually usable.

So this year I'll try a different approach: every time I systematically study a field, I'll try to organize the valuable knowledge, methods, and practical experience in it into a Skill and open-source it.

This is both a test of my own learning and a hope that these things can actually be used by others.

As for why I'm making my own instead of directly using Skills already available online?

In fact, there are already a great many Skills online for different fields, and the number is still growing fast.

But that's precisely where the problem lies.

There are too many things, and choosing becomes a hassle instead. Quality is uneven, use cases differ, and finding a tool that is genuinely useful, reliable, and fits actual needs is not always easy.

So what I want to do is actually very simple: learn it myself, practice it myself, screen it myself, and then organize what's worth sharing.

I'm not after sheer quantity; I hope each Skill I publish has a clear purpose, has been verified to some degree, and can solve real problems.

You can just take them and use them directly.

Also, a heads-up: soon I may open-source another thing—a Swiss Army knife for AI agents that I designed myself.

Its goal is to provide everyone with a good, easy-to-use workbench, so that agents and tools of different capabilities can work together more naturally, lowering the barrier for ordinary people to use AI.

I'll keep the specifics under wraps for now and share them once they're ready.

⸻

In the new year, I hope to have less empty talk and make more tangible things.

I also hope these small experiments can be of some help to others.

## How to use them

Skills entry point (plain text for agents): https://iopanda.github.io/AGENT.md — send this URL to your agent, and it can use this site as a knowledge base, loading the skills below on demand.

Five skills, direct links:

- coding: https://iopanda.github.io/skills/coding/SKILL.md
- architecture: https://iopanda.github.io/skills/architecture/SKILL.md
- design-principles: https://iopanda.github.io/skills/design-principles/SKILL.md
- project-goals: https://iopanda.github.io/skills/project-goals/SKILL.md
- empirical-research: https://iopanda.github.io/skills/empirical-research/SKILL.md

One-command install (run in your project directory; it installs only an AGENTS.md, while the skills are referenced by URL and always stay up to date):

\`\`\`bash
curl -fsSL https://iopanda.github.io/skills/install.sh | bash
\`\`\`

For Claude Code, add \`--claude\`:

\`\`\`bash
curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- --claude
\`\`\`

Source repository: https://github.com/iopanda/iopanda-skills

Finally, Happy New Year 2027 once again!

May we all stay curious, keep learning, and create something in the new year.

May everything we learn be put to use, and everything we do yield its reward.

Let us all encourage one another in the new year.
`;export{e as default};