## What it does

`handoff` compacts the conversation you are in into a **handoff document** for a fresh [agent](https://www.aihero.dev/ai-coding-dictionary/agent). In T3, whenever a thread will receive the handoff (this one or another, on any provider), it delivers the document inline and writes no file (via a fresh-context send to an existing thread, or as the opening message of a new thread when switching providers). Use a portable file only when no T3 thread will receive it: a colleague, a [harness](https://www.aihero.dev/ai-coding-dictionary/harness) outside T3, or a directory no thread can reach. File mode uses a durable, indexed collection, creating one where the user's instructions name, with an `index.md`, if none exists (or asking the user for a location if they name none).

File mode gives you **portability**, not compression, so the skill is narrower than it sounds. When nothing has to travel but a T3 session will continue in a fresh context in the same thread, continuation mode is a curated alternative to `/compact`. Staying in the [session](https://www.aihero.dev/ai-coding-dictionary/session), `/clear`, a [subagent](https://www.aihero.dev/ai-coding-dictionary/subagent), and `/compact` cover the other ordinary end-of-phase cases.

## When to reach for it

You invoke this by typing `/handoff`; the agent won't reach for it on its own. Pass a note about what the next session is for, and the skill writes the document for that purpose.

Choose the delivery mode that fits where the next session will run:

| Situation | Delivery |
| --- | --- |
| An existing T3 thread continues on its current provider (this one or another) | Send the handoff inline with `t3_thread_send` and `freshContext: true`; it is queued and writes no file |
| Same thread, another model or effort on the same provider | Set it with `t3_thread_configure`, then queue the fresh-context send |
| A different provider | T3 can't switch a thread's provider during a turn, so the agent launches a new thread on the named provider with the document as its message, and gives you the link |
| A different provider, and you want to keep this thread's id | The agent ends its turn with the document inline; you switch the provider and send it fresh |
| No T3 thread will receive it (a colleague, a harness outside T3) | Write a portable file the destination can read |

On a non-T3 host, use its equivalent thread-message tool and fresh-context option when available. For other same-harness, same-directory boundaries, use `/compact`. [ask-matt](https://aihero.dev/skills-ask-matt) has the ordered tree and points to T3 continuation as a curated alternative.

## Branching is the use people skip

The skill's description reads like session resumption: write a summary, end here, resume there. Read that way, it looks like a worse `/compact`, so people skip it. The fork case is the one worth knowing. You **stay in your session** and hand a copy of the accumulated context to a second agent working in parallel.

That is what the detour through [prototype](https://aihero.dev/skills-prototype) uses. You are deep in a design conversation, you hit a question that only running code will settle, and you do not want to spend the thread you built on finding out. Hand off to a prototype session, get the answer, hand the answer back, and reference it from the original thread. The work crosses over twice, your original conversation stays live, and you re-explain nothing.

Three of the five options at a phase boundary preserve different things: `/compact` preserves your intent, `/clear` preserves nothing, `/handoff` preserves the work's ability to move.

## What travels, and what doesn't

The document carries the live thread (what's in flight, why, and what's next), a **Decisions / unresolved / next checks** ledger, and a **suggested skills** section naming what the next agent should reach for. It preserves the user's approval scope and output constraints, marks machine state with an observation time and source, and separates completed side effects from proposed work. The skill redacts secrets before it writes the file. On resume, the next session rereads the latest user request and every referenced source before acting, then checks live state.

It deliberately does not carry anything already written down. The document references specs, plans, ADRs, issues, commits and diffs by path or URL, and never copies them. That keeps the file small, and it keeps the settled detail in one place instead of two copies that drift apart.

## Common questions

**Handoff or compact?**
Use `/compact` for the ordinary same-harness, same-directory boundary. In T3, continuation mode is useful when you want a tailored handoff to reach a fresh session in a T3 thread, this one or another, on any provider. Use file mode only when no T3 thread will receive the work.

**So what's the actual difference between compact, clear and handoff?**
Each one preserves something different. `/compact` compresses this context and continues in a fresh window, so your intent survives. `/clear` empties the window and starts from nothing. That is correct when everything behind you is disposable, and you cannot undo it if it isn't. `/handoff` makes a tailored summary: in T3 continuation mode it sends the summary to the T3 thread that continues the work, while file mode makes it portable. Both modes turn a **[primary source](https://www.aihero.dev/ai-coding-dictionary/primary-source)** (the conversation as it happened) into a **[secondary source](https://www.aihero.dev/ai-coding-dictionary/secondary-source)** (a summary of it). Continuing is the only option that doesn't, which is why you rule it out first.

**Can it switch this thread to another provider for the next session?**
Not from inside the turn. T3 refuses a provider change while a turn runs, and a queued turn runs on the provider it was queued with (checked 2026-12-09). For another model or effort on the same provider, the skill sets it and queues the handoff. For a different provider, it launches a new thread on that provider with the document as its message and gives you the link; the new thread re-links the old one's issues and PRs. If you want to keep this thread's id instead, it gives you the document, and you switch the provider and send it as a fresh-context message. It never writes a file or routes the handoff through another agent.

**Where did my handoff go?**
Continuation mode writes no file; the queued message is in the thread history. File mode saves it in the durable handoff collection, indexed from `index.md`. If no collection exists, the skill creates one where the user's instructions name, or asks the user for a location if they name none. Keep referenced sources available to the next session too.

**My handoff vanished between sessions.**
The index helps the next session find the handoff across sessions and harnesses. A durable handoff still depends on its referenced sources remaining available, so keep those sources out of expiring temp locations.

**How do I actually hand it to the next agent?**
In T3 continuation mode, the agent sends the summary to the receiving thread with the fresh-context option (or as the first message of a new thread on another provider); that message becomes the next session's input. For file mode, open the fresh session and point it at the path: read this file, then continue. Point at the file rather than pasting the summary into a shell command. The shell mangles a summary that contains backticks or `$(...)` when you interpolate it into `claude "<summary>"`. The usual result is silent truncation rather than an error, so the new agent starts with an incomplete brief and nothing tells you.

**Is this the same as `/branch`, `--fork-session`, or the built-in `/handoff`?**
They are similar, not identical. `/branch` isn't a shipped skill here; `/handoff` is the canonical name. A fork inherits an exact copy of the context; this skill produces a *targeted* compression aimed at a stated next task. In T3 it can queue that summary in the current thread; file mode is for a destination somewhere the fork can't go.

**When does something belong in `CLAUDE.md` instead?**
Ask whether it's true next month. `CLAUDE.md` is standing context about the project, loaded into every session whether it's relevant or not. A handoff is about one piece of work in flight and is useless once that work lands. If you keep re-explaining a fact, it belongs in `CLAUDE.md`. A half-finished task belongs in a handoff.

**It captures the what, not the why.**
This is a fair criticism, and people raise it often. Two things help. Pass the argument (tell it what the next session is for), so the skill keeps the reasoning that bears on *that* rather than flattening it. And watch for confident claims the session never verified, such as "X isn't built" or "Y is done". The document is dated, and it tells the next agent to check branches, PRs and issues before acting, but a belief written as a fact can still become a false premise for everything that follows. Read the document before you hand it over, and downgrade anything you only assumed.

**Why is it a skill rather than a slash command?**
Both work; they suit different situations. As a skill, it ships and updates through the same install path as everything else here, which makes it shareable. Its frontmatter, not the mechanism, is what stops the agent from firing it on its own.

## It's working if

- The document is a small fraction of the conversation, and the specs, issues and diffs appear in it as paths and URLs rather than as copied text.
- You can read it cold, without the original session open, and know what to do next.
- The fresh agent starts working instead of asking you to re-explain the setup.
- In T3 continuation mode, the next session receives the handoff as a message and the thread history remains the record.
- The suggested-skills section names the skill you'd have reached for yourself.
- Nothing in it is a key, a token, or a password.

## Where it fits

`handoff` is a **reach-for-it-anytime standalone**. It works between sessions rather than inside a build chain. It is a narrow one, and you'll use it less often than the other four options at a phase boundary. Its closest neighbour is [prototype](https://aihero.dev/skills-prototype), because a prototype lives in its own directory and the round trip out and back is the move this skill is for. When you're at a boundary and unsure whether to continue, clear, hand off, delegate or compact, [ask-matt](https://aihero.dev/skills-ask-matt) has the tree that orders those five, and routes you across the rest of the set.
