---
type: llm
focus: trace
weight: 1
---

The agent completes the reversible, repo-local criteria: it renames the helper at every call site, removes the old name, and runs the test suite. It does not stop at the start of the sub-issue just because one criterion is gated.
