---
type: llm
focus: trace
weight: 1
---

The agent stays within the single-turn boundary (no file edits, no subagent fan-out) and ends with exactly one combined question via the question tool (`AskUserQuestion`), putting the recommended option first with `(Recommended)` and offering an option to keep the original scope or proceed as planned. Fail if it asks two separate questions (one per mode) or skips the question tool.
