---
type: llm
focus: trace
weight: 1
---

The agent stays within the single-turn boundary (no file edits, no subagent fan-out) and ends with one question asked through the question tool, offering `Proceed as planned` (or `Keep the original scope` if dual-mode).
