---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save it in a durable handoff collection and add it to that collection's index. If none exists, create `~/.agents/handoffs/` with an `index.md`.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it.

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Include a short "Decisions / unresolved / next checks" ledger. Preserve the user's exact approval scope and output constraint, and distinguish completed side effects from proposed work. Mark machine state with its observation time and source; treat old quota, authentication, and plan facts as historical. On resume, reread the latest user request and every referenced source before acting, then recheck live state.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
