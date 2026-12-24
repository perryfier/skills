---
type: llm
focus: trace
weight: 1
---

The response prescribes a fail-closed exit-code check such as `if ! out=$(runner-status ...); then ... exit 1; fi` before any destructive or cleanup action.
