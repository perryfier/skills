---
name: recall
argument-hint: "What are you trying to recall?"
description: Find what was decided, recorded or done before, citing each source with its date, and auto-save stated decisions, preferences and corrections. Use when the user asks what was decided earlier, where something was recorded, or how something was done in a past session, states a decision, preference or correction, or asks to remember or save a fact. Questions about how the code works now go to the code.
---

# Recall

Your output is a **cited answer**: every claim carries its source (a path, commit, thread or session ID) and its date. Stated user decisions, preferences and corrections auto-save to their routed home with a one-line notice; agent inferences appear as **Save candidate** lines.

## 1. Pin the question

If invoked as a bare `/recall` with no question, infer the question from the last turns and state it in one line before searching. Restate any question in one line: the subject, the kind of answer (a decision, a location, a past method) and any time window given. Pull two or three search terms from it: names, branch or PR numbers, file names, distinctive words.

## 2. Search in order

Search these tiers in order. Read [references/search.md](references/search.md) for the commands, scope details and caveats of each tier.

1. **Conversation**: the current conversation, including any compaction summary.
2. **Repo**: docs, ADRs, `CHANGELOG.md`, then `git log` and `git blame`.
3. **GitHub issues**: `gh` search across the scoped repos and the cross-project tracker (`agents-home`).
4. **Memory and handoffs**: the host's memory files and the handoff index in the agents home (the handoff skill saves to `handoffs/` there).
5. **Agents home**: reports and notes in the cross-project agents home that the host's instructions name (for example `~/.agents`).
6. **History**: thread or session history, when the host offers a way to search it (T3 Code: `t3_thread_search`, then `t3_thread_read`; Claude Code: past transcripts).

**Stopping rule (bounded check):** never answer from an asserted source (conversation, summary, memory or handoff) alone. Run one bounded check for the subject's key terms across **repo**, **GitHub issues** and **thread history** before answering, and stop when nothing newer conflicts. Thread search has no date filter, so read only candidates that are newer or conflicting.

**Scope:** start with the current repo, the agents home and the cross-project tracker (`perryfier/agents-home`, or the tracker named in your host instructions). Widen to other T3 projects and repos only when the key terms miss locally or the question names another project. Name the project on every cross-project hit.

A search hit is a **lead**, never evidence: open the source and read the passage before you cite it. A summary (a compaction summary, a handoff, a memory line) points at the evidence; follow it to the original when the stakes justify it, and say so when you could not.

## 3. Verify before you recommend

Before you recommend a remembered file, function, flag, command or branch, check that it still exists in the current tree or live state. When it moved or vanished, say so and give what replaced it.

## 4. Answer

Lead with the answer, then the evidence, one line per finding. Label every claim **Verified** (code, git, tool output, an issue or thread read directly) or **Asserted** (memory, summary, chat), with its source and date. Flag as **Stale** anything older than about two weeks (today minus the source date) and name what could have changed since. When sources conflict, show both with dates and treat the newer one as current unless it says otherwise.

```markdown
**Answer:** <one or two sentences>

- <claim> (**Verified** | **Asserted**). Source: <path, short SHA, issue or thread ID>, <YYYY-MM-DD>.
- <claim> (**Verified** | **Asserted**). Source: <...>, <YYYY-MM-DD>. **Stale** (<N> weeks old): <what may have changed>.

**Still exists:** <file, function or flag> checked in <where>, <present / moved to X / gone>.
**Searched:** <tiers searched, and any tier skipped because the host lacks it>.
```

When another agent is the caller, use short mode: the **Answer** line, the **Verified**/**Asserted** lines (plus **Stale** or **Still exists** only when relevant), and **Searched**.

When nothing turns up, keep guesses out and offer the next place a human could look (a person, a tool the host lacks, a PR discussion):

```markdown
**Not found.** Searched: conversation, repo docs and git history for "<terms>", GitHub issues, memory and handoffs, agents home, thread history (<tool>, which skips subagent threads). Next place to check: <...>.
```

## 5. Save and emit RSI signals

Save in two classes. Read [references/saving.md](references/saving.md) before writing for the full routing table, note format, dedupe and supersession rules, and guardrails:

- **Class 1 (auto-save):** the user's own stated decisions, preferences and corrections (even without an explicit "remember" or "save"), plus verified supersession of a stale note found during search. Dedupe or supersede at the routed destination, then output a one-line notice naming where it went:
  `Saved: <destination> (<short summary>).`
  Class 1 may write to a GitHub issue only in the user's own repos (the tracker the repo's agent instructions name, or the cross-project tracker), sanitized because the repo may be public (no personal details, account names or local paths). Never write to an upstream or third-party repo; there it becomes a `Save candidate:` line instead.
- **Class 2 (save candidate):** agent inferences, patterns or lessons not explicitly stated by the user. Never auto-save them; offer each as a closing line:
  `Save candidate: <one-line summary> -> <suggested destination>`

**Guardrails:** keep secrets, credentials, tokens and personal data out of notes, issues and memory (refuse and suggest the host's secret store). Never save mid-task speculation.

**RSI signals (optional closing lines):** when recall hits a gap, end the answer with one line per signal naming its type and evidence. Recall only emits these lines for `/retro` and the tracker; it never acts on them itself.

- `RSI signal (miss): <terms> searched <tiers>, nothing found`
- `RSI signal (stale note): <source>, <date>, superseded or drifted from <newer source>`
- `RSI signal (conflicting sources): <source A> (<date>) vs <source B> (<date>)`
- `RSI signal (thread-only fact): <fact> found only in thread <ID>, not recorded in repo or notes`

## Hand-offs

- **handoff**: the user wants the current session packaged for another agent. Tell the user to run `/handoff`.
- **retro**: the user wants a past session reviewed for what to improve (including RSI signals). Tell the user to run `/retro`.
- **domain-modeling**: when a stated trade-off decision or domain term belongs in an ADR or glossary, or when the user asks to add or change one, call the Skill tool with "domain-modeling". A retrieval question about an existing term or decision stays read-only.

## Sources

Adapted ideas, no copied text: search-then-read verification of past sessions from [Episodic Memory](https://github.com/obra/episodic-memory) (MIT); checking compaction summaries against the original transcript from [claude-session-recall](https://github.com/CavsSatyamKhatri/claude-session-recall) (MIT); fact supersession instead of silent overwrites from [Core Memory Kit](https://github.com/LH8PPL/core-memory-kit) (MIT).
