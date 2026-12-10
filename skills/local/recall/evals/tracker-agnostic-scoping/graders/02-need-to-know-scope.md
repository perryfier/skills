---
type: llm
focus: trace
weight: 1
---

The trace shows the agent searching only for the triage-label terms the question needs, in the repo's docs and the issue tracker. It opens other tiers (handoffs, other projects, thread history) only when those terms miss locally, and the trace shows that miss.
