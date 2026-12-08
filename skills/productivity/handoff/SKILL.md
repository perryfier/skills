---
name: handoff
description: Prepare a tailored handoff for a fresh session, either in the current thread or as a portable file.
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Choose the delivery mode based on where the next session will run:

- **Same T3 thread:** If the next session continues in this thread, send the handoff document inline using `t3_thread_send` with `freshContext: true`. This queues the message for a fresh context; it does not steer the current session (the full send modes are in the `communicating` skill's `context-window.md` reference, where that skill is installed). Write no file. The thread history is the durable record. On another host, use its equivalent thread-message tool and fresh-context option when available.
- **Portable file:** If the handoff must travel to a new harness, a new directory, a colleague, or a side task forked mid-phase, save it in a durable handoff collection and add it to that collection's index. If none exists, create `~/.agents/handoffs/` with an `index.md`.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it.

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Include a short "Decisions / unresolved / next checks" ledger. Preserve the user's exact approval scope and output constraint, and distinguish completed side effects from proposed work. Mark machine state with its observation time and source; treat old quota, authentication, and plan facts as historical. On resume, reread the latest user request and every referenced source before acting, then recheck live state.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
