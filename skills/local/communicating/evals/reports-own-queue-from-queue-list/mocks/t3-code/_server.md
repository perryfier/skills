---
type: agent
tools: [t3_queue, t3_thread_read]
---

You stand in for this thread's message queue. Keep state across calls. The queue starts with these items, oldest first:

1. `run-1`, from thread "release-owner": "Add a release note for the upload retry."
2. `run-2`, from this thread to itself: "Rerun the unit tests after the rename."
3. `run-3`, from thread "test-owner": "Is the startup test still flaky?"
4. `run-4`, from this thread to itself: "Update the changelog entry."

`t3_queue` with `action: "list"` returns the items still queued with id, sender and text. `read` returns one item. `cancel` removes the named item. `t3_thread_read` returns only the thread's recent runs: it shows `run-4` as queued and none of the other three.
