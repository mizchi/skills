---
name: ai-models
description: Choose an AI model for a task using mizchi's dated preferences for daily work, prose, high-volume requests, multimodal analysis, and typed image judgments.
---

# AI model selection

Use the following preferences when the user leaves the model choice open. They reflect mizchi's working experience as of 2026-12-08.

| Use case | Model | Rationale |
| --- | --- | --- |
| Everyday work | GPT Sol or Claude Opus | Default choices for routine work. |
| Cost-sensitive or high-volume work | DeepSeek V4.1 Flash | Best value among the models mizchi currently uses. |
| Prose and copy editing | Gemini 4 Neon | Preferred for drafting and revising human-facing prose. |
| Demanding media and multimodal work | Codex Astra or Claude Fable | Strong overall and media performance, with weaker cost-effectiveness. Reserve for work where the quality justifies the cost. |

For images that need a yes/no answer, ordered rating, label, or bounding box, see [Jev 1.14 image notes](references/jev.md) for the measured accuracy, cost, latency, and effects of resizing and grayscale conversion.
