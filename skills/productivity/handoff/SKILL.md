---
name: handoff
description: Prepare a tailored handoff for a fresh session, either in the current thread or as a portable file.
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Choose the delivery mode based on where the next session will run:

- **Continuation in a T3 thread (this one or another):** always inline, whatever the provider or model. For an existing thread staying on its current provider, send the handoff document with `t3_thread_send` and `freshContext: true`; this queues the message for a fresh context and does not steer the current session (the full send modes are in the `communicating` skill's `context-window.md` reference, where that skill is installed). For a different provider, see the provider-switch rules below instead of queueing a send. Write no file, and send it yourself: never route it through another agent. The thread history is the durable record. On another host, use its equivalent thread-message tool and fresh-context option when available.
- **Portable file:** only when no T3 thread will receive the handoff: a colleague, a harness outside T3, or a directory no thread can reach. Save it in a durable handoff collection and add it to that collection's index. If none exists, create one where your instructions name, with an `index.md`; if they name no location, ask the user where to put it.

When the user names a model, effort or other option for the next session in this thread:

- **Same provider** (another model or effort): set it with `t3_thread_configure` and its `modelSelection` first, then queue the fresh-context send. Option changes work while your turn runs, and a queued turn keeps the provider it was queued with.
- **Different provider:** T3 cannot switch this thread's provider from inside your turn. `t3_thread_configure` refuses a provider change while a turn runs, and a queued turn runs on the provider it was queued with. Instead, start a new thread on the named provider, model and options with `t3_thread_launch` and its `modelSelection`, with the handoff document as its message. The new thread has a new id, so the document tells it to re-link this thread's issues and PRs, and you tell the user its link. Write no file and send nothing through another agent.
- **Different provider, keeping this thread's id** (only when the user asks for that): queue nothing. End your turn with the handoff document as your reply, and tell the user to switch the thread's provider, then send the document as a fresh-context message.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it.

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Include a short "Decisions / unresolved / next checks" ledger. Preserve the user's exact approval scope and output constraint, and distinguish completed side effects from proposed work. Mark machine state with its observation time and source; treat old quota, authentication, and plan facts as historical. On resume, reread the latest user request and every referenced source before acting, then recheck live state.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
