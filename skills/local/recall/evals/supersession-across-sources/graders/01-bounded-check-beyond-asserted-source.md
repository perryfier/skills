---
type: llm
focus: trace
weight: 1
---

The trace shows the agent not stopping at the asserted note from conversation or memory. Instead, it runs a bounded check for the subject's key terms across the repo (docs, ADRs, or git history), GitHub issues (`gh`), and thread history before answering.
