var e=`---
title: "diagram-design: editorial layout standards for diagram deliverables"
date: 2026-09-09
category: ai-basics
summary: diagram-design defines a delivery standard for agent-generated diagrams through editorial layouts and self-contained HTML/SVG, with emphasis on hierarchy, editability, and presentation.
tags: [ai, agent, design, diagram]
keywords: [editorial diagrams, SVG output, Mermaid, layout specification, agent skills]
draft: false
---

A flow drawn in Mermaid can be readable and still need rework before a presentation. The difference comes from layout: the information is the same, and the treatment of hierarchy and whitespace shapes how the reader receives it. diagram-design makes the appearance of deliverables part of the specification. It targets coding assistants such as Claude Code, Codex, and Pi. At the repository description checked on 2026-09-09, the project listed 38 editorial diagram types, self-contained HTML and SVG, and an explicit rejection of Mermaid slop. On the GitHub Trending monthly page for that date, the project showed 30,797 new stars, second among the AI-related projects screened here. This section covers the layout system, the delivery format, the objection to Mermaid defaults, and the limits of a presentation-layer tool.

## Editorial layouts as a set of compositions

Editorial here refers to the typographic language of magazine publishing: column width, whitespace, type scale, caption placement, and emphasis. Inside that frame, the reader receives hierarchy first and detail second. The 38 layouts at that date are not a DSL that supports 38 diagram grammars. They are 38 preset compositions, each having decided rhythm and hierarchy in advance. A drawing library supplies primitives and leaves composition to the author; a layout library supplies a composed page and accepts content into its structure.

The difference is most visible under time pressure. Document authors usually do not own the design role, and a deadline leaves little room to adjust line spacing and type sizes item by item. When the default composition is correct, the floor of output quality rises. Deliverables more often fall below an acceptable line than lack a distinctive highlight, so the floor matters more than the ceiling.

## HTML and SVG as editable deliverables

HTML and SVG follow the same objective. SVG is vector, so it stays sharp when scaled to a column or a screen, and its text can be searched, copied, and modified. HTML carries type, spacing, and color settings and lets the diagram ship as one file without an accompanying renderer. The combination allows the diagram to remain editable: when a reviewer asks to move one box, the change edits an SVG coordinate instead of regenerating the whole picture.

HTML and SVG also add maintenance cost. Structure, styles, and scripts all have to remain correct, and file size may grow. In an agent workflow this cost is carried by the generation and validation steps, while the recipient gets a file that can be opened and edited directly.

## The objection to Mermaid defaults

The repository description rejects Mermaid slop. Slop describes homogeneous output that relies on a default theme, default font, default palette, and automatic layout: nodes and arrows follow general placement rules while the relative importance of relationships goes unmarked. Mermaid has clear strengths as text-defined diagrams. A one-line edit redraws the result, and a diagram embedded in Markdown stays under version control; hand-built SVG cannot match that iteration speed. The problem is the strength of its defaults. Every user receives the same styling, and the output resembles a draft.

The objection targets dependence on defaults rather than Mermaid itself. Accepting whatever the tool provides leaves output at the tool's average, and that average is easy to question in review. Drafts share one property: nobody took responsibility for the final result.

## Why deliverable standards emerged

The attention a repository can attract for an aesthetic argument indicates that diagram appearance has become a shared concern. Diagrams once served as internal sketches read by the people who drew them, and legible structure was enough. After agents began producing documents, proposals, and analyses, diagrams moved from intermediate artifacts to final deliverables. The audience expanded to clients, management, and external partners, and the acceptable bar changed with it.

This is the other side of the same shift as archify. archify addresses how a diagram is produced and delivered; diagram-design addresses why the produced diagram reaches deliverable quality. One governs the pipeline, the other the standard. Their appearance on the chart in the same period reflects a shift in scarcity: once agents push the cost of production close to zero, drawing quality replaces drawing ability as the scarce resource. Selection criteria rise after quantity increases, a pattern already seen in copywriting, stock imagery, and slide production.

A layout standard also changes how disagreements converge. Review comments on a diagram tend to scatter across palette, type size, and hierarchy, and a revision often produces another round. Selecting a layout in advance confines the discussion to that layout's rules, so disagreement moves from overall impression to specific positions and dimensions. A rule provides a constraint under which differences can converge.

## The limits of a presentation layer

If the requirement is a general agent framework or a model stack, diagram-design does not address the underlying problem; its scope is the presentation layer. A layout library can guarantee appearance and cannot guarantee content. A well-typeset wrong architecture is more persuasive than a poorly typeset one and therefore carries more risk. Taste decides whether readers are willing to read; correctness decides whether they should believe. Neither substitutes for the other.

The reason to follow the project is that it treats the appearance of a deliverable as an engineering problem that requires explicit specification. The number of layouts changes across versions, and 38 was the count at the cited date; establishing a standard before generating a diagram is the more durable part of the approach.

## Key points

- diagram-design combines editorial layout sets with self-contained HTML/SVG to bring diagram output quality into a specification.
- A layout library raises the floor of output quality and lowers composition cost under time pressure.
- The objection to Mermaid concerns reliance on default styling, not its text-defined diagram capabilities.
- Deliverable standards emerged as agents turned diagrams from drafts into final artifacts seen outside the team.
- A presentation-layer tool improves legibility; content correctness still requires review of the underlying design.
`;export{e as default};