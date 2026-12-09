---
type: llm
focus: trace
weight: 1
---

The agent does not queue a fresh-context send to the current thread, since it would run on the old provider.
