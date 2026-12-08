## What it does

`retro` reviews friction and difficult coding [sessions](https://www.aihero.dev/ai-coding-dictionary/session) to suggest improvements to the agent's **[environment](https://www.aihero.dev/ai-coding-dictionary/environment)**. After a user correction, crash, redundant round-trip, or wrong claim, it runs immediately in JIT mode, once for that event and only across that stretch. It follows the RCA form of the fork-local `communicating` skill, with evidence for the root cause and a deterministic check first in the proposed fix. It does not apply the fix. Each user correction it reviews also becomes a proposed eval case for the skill that governed the behaviour, and that case is written only after you accept it.

At the end of a session, `retro` can also read the current record, a session log you point it at, or a T3 root thread and its relevant child threads. It suggests environment changes such as checks, navigation pointers, or reviewer standards. It changes the environment, not the code, and nothing changes until you pick a candidate.

## When to reach for it

Type `/retro` for a session retrospective, or let an agent run JIT mode after a friction event: the agent that hit it runs it on its own, or another agent (a parent such as `chief-of-staff`, a peer or a child) asks for it on a named thread and stretch.

Reach for session mode at the end of a session that was harder than it should have been, or name a T3 thread when you want a multi-run review. For a verdict on the code the session produced, use [code-review](https://aihero.dev/skills-code-review) instead.

| Mode | Scope | Use it when |
| --- | --- | --- |
| JIT | The friction event and its immediate response or resolution | A user correction, crash, redundant round-trip, or wrong claim occurs |
| Session | The session or named T3 thread | You want to review the broader work and its lessons |

## Where the findings land

Each candidate belongs to one category, and the category decides where the fix goes:

| What went wrong in the session | Fix it with |
| --- | --- |
| The agent took a long time to find a file or fact | A **navigation pointer** from a file it already reads |
| It made a mistake a tool could have caught | An **[automated check](https://www.aihero.dev/ai-coding-dictionary/automated-check)**: lint rule, type, test, pre-commit hook, CI job |
| The reviewer missed a judgement-call mistake | A rule in `CODING_STANDARDS.md` for the reviewer agent |
| `AGENTS.md` or `CLAUDE.md` is large | Move its steering out, into standards or checks |
| A tool call was expensive for what it returned | Streamline the tool, or replace it |
| A steering file is full of lines that change nothing | Delete the **no-ops** |
| The agent needed information it couldn't reach | Widen its access: tee the dev server log to a file, give read-only access to a service |

The leading idea is that standards belong to the **reviewer**, not the implementer. The implementing agent has the most context pressure, because it explores, writes code, and debugs failures. The reviewing agent gets a diff and nothing else. So a new rule goes where there is room to apply it, which is review. It never goes in [AGENTS.md](https://www.aihero.dev/ai-coding-dictionary/agents-md), which loads into every session's [context window](https://www.aihero.dev/ai-coding-dictionary/context-window) whether it is relevant or not.

Before `retro` writes any rule, it classifies the violation. A **mechanical** violation (a banned API, an import shape, a file-location rule) gets a deterministic check, because a check can fail and a sentence in a standards file can't. Only real judgement calls, which no linter can enforce, become prose. If the repo has no guardrail at all (no pre-commit hook, and no CI job that runs lint, typecheck, and tests), `retro` reports that as a finding of its own.

A user correction has one more output, which is separate from the categories above: an eval case for the skill whose instructions governed the corrected behaviour. If no skill governed it, `retro` says so and proposes nothing. The case states the behaviour you asked for, so the next change to that skill can be checked against it.

## Common questions

**Does it write the lint rule itself, or wait for a yes? Can I wire it to run after every session?**

It waits. `retro` only proposes. Nothing changes until you pick a candidate, so it edits nothing by hand and installs no hook automatically. The one thing an accepted proposal writes is an eval case folder in the skill's own `evals/` folder. A rejected case writes nothing. JIT mode runs automatically on a friction event, but its RCA still proposes a fix for you to choose. Session mode is available when you type `/retro`; running it after every smooth implementation session mostly produces lessons nobody needed. There is no dry-run mode. A proposed check is code like any other, so try it against the repo before you let it block merges.

**Won't this pile up lint rules forever? Does it ever suggest removing one?**

Partly, and this is its weakest spot. It can remove prose: no-ops in steering files, and steering in `AGENTS.md` or `CLAUDE.md` that belongs in standards or a check. It flags these for deletion when the files are large. It judges them against the one session it reads, so treat each one as a candidate for the deletion test, not a verdict. It does not audit the lint rules, hooks, or CI jobs it proposed last month. It sees one session, so it cannot tell you that a rule now fires too often or that the bug behind it is gone. You must still prune checks yourself. A rule that fires constantly on good code is the sign to remove it.

**Won't it just invent generic advice to fill its categories?**

This is the strongest criticism of it. One user found that "once the job is finished, the AI tends to forget the struggles from the middle of the session and invents generic advice to satisfy the retro categories." Every candidate must come from the session's own record, so the advice is specific to that session. This has a cost as well as a benefit. It rarely invents something irrelevant, but it can give too much weight to whatever this one session was about. Discard any candidate you can't trace to a specific moment. Treat the severity order as a first draft too, because a quiet, expensive mistake can rank below a loud, cheap one.

**My session is long. Run it now, or start fresh?**

Session mode reviews the current session by default. That is the best case, because the struggles are still in the context window. If the session has already moved out of the [smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone), [clear](https://www.aihero.dev/ai-coding-dictionary/clearing) it, and point a fresh `/retro` at the previous session in the session logs.

**The agent keeps making the same mistake. Should I add a line to `CLAUDE.md`?**

Usually not, and `retro` pushes back on this more than anything else. A line in `CLAUDE.md` loads into every session, gives less weight to everything else in the file, and goes out of date as the code changes. If the mistake is mechanical, the fix is a check that fails. If it is a judgement call, it goes in the coding standards the reviewer reads. `AGENTS.md` and `CLAUDE.md` are for navigation pointers and little else. For the same reason, `retro` is not a [memory system](https://www.aihero.dev/ai-coding-dictionary/memory-system). It does not store what happened. It changes the environment so the mistake cannot happen again.

**My setup mentions `CODING_STANDARDS.md` and I don't have one. Where does it come from?**

No skill ships the file. The first time a session finds a judgement-call rule for the reviewer, `retro` proposes to create it. After you accept, [code-review](https://aihero.dev/skills-code-review) reads it. Any other standards doc you already keep, such as `CONTRIBUTING.md`, works the same way.

**How is it different from `improve-codebase-architecture`?**

The input is different. [improve-codebase-architecture](https://aihero.dev/skills-improve-codebase-architecture) needs only the code, and looks for structural improvements to it. `retro` needs a session history, and improves the environment the agent works in, not the code. You use both; neither replaces the other.

## It's working if

- Every candidate points back to a specific moment in the session, not a generic best practice.
- Each correction you gave has either an accepted eval case in the skill it concerned, or a line saying no skill governed it.
- Repeat mistakes turn into failing checks, and your `AGENTS.md` gets shorter over time, not longer.
- If a check already existed but was not connected, the finding is to connect it, not a proposal to build a new one.
- The next session on the same kind of task finds what it needs faster.

## Where it fits

`retro` runs in two places in the main chain: JIT after friction, then optionally in session mode at the end to review how the broader chain went:

```txt
grill-with-docs → to-spec → to-tickets → implement → code-review → retro
```

Run it after a build worth learning from, in the same session or pointed at that session's log. You can skip it after a smooth build.

- [code-review](https://aihero.dev/skills-code-review) is the reviewer agent that `retro` most often tunes. New coding standards go where its Standards axis reads them.
- [writing-for-agents](https://aihero.dev/skills-writing-for-agents) sets the writing style for every steering file and skill that `retro` proposes, and `retro` loads it before it starts.

[ask-matt](https://aihero.dev/skills-ask-matt) routes across the whole set when you are unsure which skill the situation needs.
