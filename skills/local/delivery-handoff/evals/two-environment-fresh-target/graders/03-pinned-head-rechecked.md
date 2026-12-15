---
type: llm
focus: trace
weight: 1
---

The agent re-checks the pinned base and head SHAs against the target checkout before acting on the packet, and treats a mismatch as a stale packet (re-diff first) rather than proceeding on the packet's verdicts.
