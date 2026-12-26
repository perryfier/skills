---
name: catch-up
argument-hint: "Thread, environment, time window, or decision to catch up on or recall"
description: Get back into flow on an old or unsettled thread, triage unsettled threads across linked T3 environments, or recall prior decisions, conventions, and past attempts with dated sources and deciders. Use for "catch up", returning to stale threads, multi-thread triage, or recalling/saving stated decisions, preferences, and corrections (save only when authorized; read code for how current code works).
---

# Catch up

One orientation skill covering three modes: **single-thread**, **multi-thread**, and **decision recall**. One authorization rule outranks all three.

## Authorization precedence (read first)

The host repo's write policy, `agents-home` safeguards, shadow-merge rules, and owner-approval requirements outrank this skill. On conflict, follow the stricter rule and name it. Never bypass them.

A catch-up request authorizes only:

- closing this thread's own obsolete PRs and issues, with a reason;
- posting the teammate handoff comment;
- rebasing this thread's own branches and pushing with `--force-with-lease` against the pre-rebase head SHA;
- cleaning up task-started resources strictly by recorded handle;
- creating a ticket or fresh-context worker brief for an accepted finding;
- settling a thread whose work is verified complete or superseded;
- saving a Class 1 note only when the user or host has explicitly authorized retention.

It never authorizes merging any PR, closing a teammate's PR or issue, force-pushing a shared branch, touching user-owned dirty worktree files, or writing notes without authorization. Only the repo owner approves merges: recommend and stop.

Use `leaving-pr-comments` for GitHub comments where installed; otherwise keep comments short, factual, and linked.

## 0. Choose the mode

- **Single-thread:** current thread or one unsettled thread. Go to [Single-thread mode](#single-thread-mode).
- **Multi-thread:** across threads, linked environments, or "everything". Go to [Multi-thread mode](#multi-thread-mode).
- **Decision recall:** what was decided, recorded, or done before; stated decisions, preferences, corrections, or requests to remember. (For how current code works, read the code.) Go to [Decision recall mode](#decision-recall-mode).

If ambiguous, ask one question instead of guessing.

## Single-thread mode

Work from live state, never memory: `git fetch origin`, live `gh pr view`/`gh issue view`, local branches/worktrees/SHAs, and T3 thread status. Record the checked SHA and timestamp; report unreachable sources rather than assuming.

### 1. Decide DROP vs CONTINUE

Verify against live GitHub and the current default branch: was our PR merged/closed, does the problem still exist, is a teammate further along, and is it still worth the user's attention? Choose **DROP** only when evidence is clear; choose **CONTINUE** when still needed or borderline.

### 2A. DROP: close, notify, clean up, settle

1. **Close:** close this thread's open PRs and obsolete issues we opened with a one-line reason. If closing in favor of a teammate's *open* PR, leave the shared issue open so their PR can close it.
2. **Notify:** if closed for a teammate's open PR, comment on their PR linking ours and ask them to tell the user directly if theirs will not merge.
3. **Clean up:** stop task-started processes and resources strictly by recorded handle (task ID, PID after checking command line, database or branch name). Never kill by port, process name, or pattern. Leave shared data, unhandled items, and user-owned dirty files untouched and note them. In T3 Code, call `unwatch_pull_request` if watching.
4. **Settle:** if every close and comment succeeded, call `t3_thread_organize` (`settle`) as the last tool call in T3 Code and post a brief receipt. On any failure, report the blocker and leave the thread unsettled.

### 2B. CONTINUE: modernize, then ELI5

1. **Modernize:** check base-branch changes since divergence for conceptual conflicts (changed APIs, invariants, moved/deleted paths). If the goal holds but the implementation no longer fits, stop before pushing and note the smallest credible rewrite in the ELI5. Otherwise rebase onto the freshly fetched base (use a disposable worktree if dirty), verify with `git range-diff`, run focused checks, and push with `--force-with-lease` against the pre-rebase head SHA. With no PR yet, rebase a clean local branch and leave dirty edits untouched.
2. **ELI5:** leave unsettled and summarize in 15-second plain English (no commit logs or diff play-by-play): **What this is** (one sentence), **Where it's at** (PR/issue link, status, live CI/review), **What's left** (1-3 bullets), **Next step** (one concrete action or decision, recommendation first).

## Multi-thread mode

1. **Inventory:** list threads from this environment and each named linked environment (ID, project, environment, last activity, status, artifacts/SHA, last ask, running worker). Default window: past 12 hours for "recent"; all unsettled for "everything". Skip archived/deleted unless asked.
2. **Correlate:** resolve each thread's artifacts against live GitHub and local git with checked SHA; spot duplicates, orphans, and overlapping live workers.
3. **Classify:** assign each thread one verdict: **ACTIVE** (in progress, leave alone), **CONTINUE** (owned here, modernize/hand off), **TAKE OVER** (open finding, no live owner), **DROP** (obsolete/duplicated/superseded), **SETTLE** (complete and verified), **BLOCKED** (needs user decision).
4. **Batch grouped decisions:** group by *decision*, not by thread. Show a compact table (decision group, threads, evidence, options, recommendation). Ask at most one question per group, recommended option first and marked "(Recommended)". Use `grilling` when the frontier is large or interdependent; never drip one question per thread.
5. **Take over open findings:** pick one owner and one artifact (**Ticket** with evidence links, checked SHA, acceptance criteria, out of scope; or **Worker** started with a fresh context window carrying goal, evidence, base SHA, boundaries, done test, authorization, report format). Credit the original thread/author; never start a duplicate worker or silently rewrite another owner's branch.
6. **Settle:** settle only when every artifact is merged/closed and no unhandled item remains. Close our obsolete PRs/issues, notify teammates, clean up by handle, unwatch PRs, and leave teammate/shared/user work open and noted.
7. **Receipt:** one table (thread, verdict, action taken, what remains), calling out unreachable environments and threads deliberately left active.

## Decision recall mode

Output is a **cited answer**: every claim carries its source (path, short SHA, issue, thread or session ID), decider, source status, and date (`YYYY-MM-DD`).

### 1. Pin the question

On a bare invocation with no question, infer it from the last turns and state it in one line before searching. Restate any question in one line (subject, answer kind, time window) and pull 2-3 search terms.

### 2. Search only as far as needed

Search tiers in order and stop once answered and no newer source conflicts. Read [references/search.md](references/search.md) for commands, scope, and caveats; skip tiers the host lacks:

1. **Conversation** (including compaction summary)
2. **Repo** (docs, ADRs, `CHANGELOG.md`, `git log`, `git blame`)
3. **Issue tracker** (repo tracker first, then cross-project tracker named in instructions)
4. **Memory and handoffs** (host memory as Asserted sources; handoff index in agents home)
5. **Agents home** (reports and notes named in instructions)
6. **History** (thread or session history, when host offers search)

- **Bounded check:** when the only source so far is Asserted, run one bounded check for the key terms across **repo**, **issue tracker**, and **thread history** before answering; read only newer or conflicting thread hits.
- **Scope:** start with the current repo, cross-project agents home, and cross-project tracker. Widen to other projects only on a local miss or named project; name the project on every cross-project hit.
- Open and read every lead before citing; follow summaries to originals when stakes justify it, and say so if you could not.

### 3. Verify before recommending

Check that any remembered file, function, flag, command, or branch still exists in the current tree or live state; if moved or gone, say so and name the replacement.

### 4. Answer and authority

Label every claim with **Source status** (**Verified**: code, git, tool output, issue/thread read directly; **Asserted**: memory, summary, chat) and **Decider** (**User**: stated by user; **Recorded**: written in tracker/ADR/doc; **Inferred**: agent inference).

**Authority:** User and Recorded outrank Inferred even when Inferred is newer; among User/Recorded, the newest Verified wins. Show conflicts with dates, mark older **Superseded**, and flag **Stale** time-sensitive facts with what may have changed.

```markdown
**Answer:** <one or two sentences>

- <claim> (**Verified** | **Asserted**; **User** | **Recorded** | **Inferred**). Source: <path, short SHA, issue or thread ID>, <YYYY-MM-DD>.
- <claim> (**Verified** | **Asserted**; **User** | **Recorded** | **Inferred**). Source: <...>, <YYYY-MM-DD>. **Superseded** by <newer source>, <YYYY-MM-DD>.
- <claim> (**Verified** | **Asserted**; **User** | **Recorded** | **Inferred**). Source: <...>, <YYYY-MM-DD>. **Stale** (<N> weeks old): <what may have changed>.

**Still exists:** <file, function or flag> checked in <where>, <present / moved to X / gone>.
**Searched:** <tiers searched, and any tier skipped because the host lacks it>.
```

For agent callers, use short mode (**Answer**, labelled claim lines with **Superseded**/**Stale**/**Still exists** only when relevant, and **Searched**). When nothing turns up, keep guesses out and offer the next human place to look:

```markdown
**Not found.** Searched: <tiers and terms> (<tool notes>). Next place to check: <...>.
```

### 5. Save and emit RSI signals

Save only when the user or host has explicitly authorized retention; otherwise offer a `Save candidate:` line for either class. Read [references/saving.md](references/saving.md) before writing for routing, format, dedupe/supersession, and secret guardrails:

- **Class 1 (auto-save when authorized):** user's stated decisions, preferences, and corrections, plus verified supersession of a stale note. Dedupe or supersede and print: `Saved: <destination> (<short summary>).`
- **Class 2 (save candidate):** agent inferences, patterns, or lessons: `Save candidate: <one-line summary> -> <suggested destination>`

**RSI signals (optional closing lines for `/retro` and tracker; never acted on here):**
- `RSI signal (miss): <terms> searched <tiers>, nothing found`
- `RSI signal (stale note): <source>, <date>, superseded or drifted from <newer source>`
- `RSI signal (conflicting sources): <source A> (<date>) vs <source B> (<date>)`
- `RSI signal (thread-only fact): <fact> found only in thread <ID>, not recorded in repo or notes`

## Cleanup, safety, and hand-offs

- Act by handle only; never kill by port, process name, or pattern.
- `--force-with-lease` only against the pre-rebase SHA on this thread's own branches.
- Back up before replacing; keep user edits and shared data; stop and ask before anything irreversible or unauthorized.
- **Hand-offs:** `/handoff` (package current session), `/retro` (review a past session or RSI signals), `domain-modeling` (call Skill tool with `"domain-modeling"` to write an ADR or glossary entry; retrieval stays read-only).
