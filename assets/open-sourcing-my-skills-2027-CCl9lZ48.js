var e=`---
title: 2027，保持好奇，保持创造
date: 2027-01-01
category: musings
summary: 元旦开年第一篇：开源五个 skills，两个愿力——帮新手度过被 AI 冲击的新手期；深入各行业，学一个领域就做成一个 skill。网上 skill 太多，我来做严选。
tags: [skills, 开源, AI Agent, 新年]
keywords: [agent skills, 开源, design-principles, project-goals, empirical-research, Trellis]
draft: false
---

![2027，保持好奇，保持创造](/media/posts/open-sourcing-my-skills-2027/cover.png)

首先，给大家拜个年。

祝大家 2027 年新年快乐！

新的一年，准备做一些新的尝试。

今年，我打算逐步开源自己整理和制作的一系列 Skills。

![五个 skill：两个做事的手册，三个做决定的地基](/media/posts/open-sourcing-my-skills-2027/diagrams/01-skills-map.png)

为什么要做这件事？大概有两个原因。

其一，是希望帮助更多人更快地度过 AI 时代的「新手期」。

AI 对行业新手的冲击，可能远比对资深从业者的冲击更大。过去需要花费大量时间积累经验、熟悉工具、理解工作流程的事情，现在借助 AI，已经有机会以更低的成本完成。

但工具的门槛降低，并不意味着知识本身不再重要。

我希望通过自己整理的 Skills，把一些已经验证过的方法、经验和工作流程沉淀下来，让刚进入某个领域的人能够更快上手，少走一些弯路。

把时间从重复摸索中省出来，留给更值得投入的事情：理解行业、积累经验，以及建立自己的判断力。

其二，是希望借此真正深入了解更多行业。

今年，我给自己定了一个目标：尽可能多地接触和学习不同领域的知识。

但我也逐渐意识到，如果只是阅读资料、做做笔记，再把学到的东西整理成文章，多少还是有些浮于表面。

知识的真正价值，不仅在于能够复述，更在于能否将其转化为实际可用的东西。

所以，今年会尝试换一种方式：每当系统性地学习一个领域，就尝试将其中有价值的知识、方法和实践经验整理成一个 Skill，并将它开源出来。

这既是对自己学习成果的一次检验，也希望能让这些东西真正被其他人使用。

至于为什么要自己做，而不是直接使用网络上已有的 Skills？

事实上，现在网络上已经有大量面向不同领域的 Skills，数量还在快速增长。

但问题也恰恰在这里。

东西太多了，选择反而成了一件麻烦事。质量参差不齐，适用场景各不相同，找到一个真正好用、可靠、符合实际需求的工具，并不总是那么容易。

所以，我想做的事情其实很简单：自己学习、自己实践、自己筛选，再把值得分享的东西整理出来。

不追求数量上的堆积，更希望每一个发布出来的 Skill 都有明确的用途，经过一定程度的验证，能够解决实际问题。

大家拿来直接使用就好。

另外，提前预告一下，近期还可能会开源另一项东西：一套我自己设计的 AI Agent 瑞士军刀。

它的目标是为所有人提供一个好用、易用的工作台，让不同能力的 Agent 和工具能够更自然地协同起来，降低普通人使用 AI 的门槛。

具体细节就先卖个关子，等准备得差不多了再和大家分享。

⸻

新的一年，希望自己能少一些空谈，多做一些实际的东西。

也希望这些小小的尝试，能够给其他人带来一点帮助。

## 怎么用

Skills 入口（给 agent 读的纯文本）：https://iopanda.github.io/AGENT.md —— 把这个地址发给你的 agent，它就能把本站当知识库用，并按需加载下面的 skills。

五个 skill 直达：

- coding：https://iopanda.github.io/skills/coding/SKILL.md
- architecture：https://iopanda.github.io/skills/architecture/SKILL.md
- design-principles：https://iopanda.github.io/skills/design-principles/SKILL.md
- project-goals：https://iopanda.github.io/skills/project-goals/SKILL.md
- empirical-research：https://iopanda.github.io/skills/empirical-research/SKILL.md

一键安装（在你的项目目录里执行，只装一个 AGENTS.md，skills 按 URL 实时引用、永远是最新版）：

\`\`\`bash
curl -fsSL https://iopanda.github.io/skills/install.sh | bash
\`\`\`

用 Claude Code 的加 \`--claude\`：

\`\`\`bash
curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- --claude
\`\`\`

源码仓库：https://github.com/iopanda/iopanda-skills

最后，再次祝大家 2027 年新年快乐！

愿新的一年，大家都能保持好奇，持续学习，有所创造。

愿所学皆有所用，所做皆有所得。

新年共勉。
`;export{e as default};