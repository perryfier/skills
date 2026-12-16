---
name: catch-up
argument-hint: "Thread, environment, or time window to catch up on"
description: Get the user back into flow on an old or unsettled thread, or clear it out when the work is no longer needed. Use when the user says "catch up" or "catch me up", returns to a stale thread, asks what happened while they were away, or asks to triage several unsettled threads across linked T3 environments and decide what to drop, continue, take over, or settle.
---

# Catch up

Catch up has one job: reduce an old thread to either a 15-second re-entry or a
clean exit. It has two working modes, single-thread and multi-thread, and one
authorization rule that outranks both.

## Authorization precedence (read first)

The host repo's write policy, the `agents-home` safeguards, shadow-merge rules,
and owner-approval requirements outrank this skill. When they conflict, follow
the stricter rule and say which one you followed. Never bypass them.

A catch-up request authorizes only:

- closing this thread's own obsolete PRs and issues, with a reason;
- posting the teammate handoff comment;
- rebasing this thread's own branches and pushing with `--force-with-lease`
  against the pre-rebase head SHA;
- cleaning up resources this task started, strictly by recorded handle;
- creating a ticket or a worker brief for an accepted finding;
- settling a thread whose work is verified complete or superseded.

It never authorizes merging any PR, closing a teammate's PR or issue,
force-pushing a shared branch, or touching user-owned dirty worktree files.
Only the repo owner approves merges: if a merge is the right next step,
recommend it and stop.

Use the `leaving-pr-comments` convention for GitHub comments where that skill
is installed. Otherwise keep each comment short, factual, and linked.

## 0. Choose the mode

- **Single-thread:** the current thread is named, or only one thread is
  unsettled. Go to [Single-thread mode](#single-thread-mode).
- **Multi-thread:** the user asks across threads, linked environments, or
  "everything", or several threads are unsettled. Go to
  [Multi-thread mode](#multi-thread-mode).

If the request is ambiguous, ask one question instead of guessing.

## 1. Gather evidence

Work from live state, never from memory:

- `git fetch origin` and read the current default branch, not a cached one.
- Live GitHub state for every PR and issue (`gh pr view`, `gh issue view`),
  including merge, close, draft, checks, and review state.
- Local branches, worktrees, and their head SHAs.
- T3 thread status for this environment, and linked environments when the user
  asks for them.

Record the SHA and timestamp you checked. If a source is unreachable, say so and
keep it out of the verdict rather than assuming.

## Single-thread mode

### 1. Check whether the work is still needed

Verify against live GitHub and the current default branch:

- Was our PR already merged or closed?
- Does the problem still exist on the default branch, or was it fixed,
  removed, or obsoleted by newer architecture?
- Is a core teammate already further along, with a merged fix or a further
  open PR?
- Is it still significant enough to deserve the user's attention?

Choose **DROP** only when the evidence is clear. Choose **CONTINUE** when the
work is still needed or when dropping would be a borderline call.

### 2A. DROP: close, notify, clean up, settle

1. **Close:** close this thread's open PRs and the obsolete issues we opened,
   each with a one-line reason. If closing in favor of a teammate's *open* PR,
   leave the shared bug or feature issue open so their PR can close it.
2. **Notify:** if closed in favor of a teammate's open PR, comment on their PR
   that ours (link it) was closed in favor of theirs, and ask them to tell the
   user directly if theirs will not merge.
3. **Clean up:** stop task-started processes and resources (dev servers,
   watchers, tunnels, preview processes, temp databases or branches) strictly by
   recorded handle: task ID, PID after checking its command line, or database or
   branch name. Never kill by port, process name, or pattern. Leave shared data,
   unhandled items, and user-owned dirty files untouched and note them. In T3
   Code, call `unwatch_pull_request` if watching.
4. **Settle:** if every close and comment succeeded, call `t3_thread_organize`
   with `settle` as the last tool call when in T3 Code, then post a brief
   receipt. On any failure, report the blocker and leave the thread unsettled.

### 2B. CONTINUE: modernize, then ELI5

1. **Modernize:**
   - Check base-branch changes since divergence for conceptual conflicts
     (changed APIs, invariants, or moved or deleted paths). A clean rebase does
     not prove the implementation still fits.
   - If the goal still holds but the implementation no longer fits, stop before
     pushing and note the smallest credible rewrite in the ELI5.
   - Otherwise rebase onto the freshly fetched base (use a disposable worktree
     if the active one has uncommitted user edits), verify intent with
     `git range-diff`, run focused checks for the touched area, and push with
     `--force-with-lease` against the pre-rebase head SHA.
   - With no PR yet, rebase a clean local branch onto the latest base and leave
     dirty edits untouched.
2. **ELI5:** leave the thread unsettled and summarize in plain English, short
   enough to scan in 15 seconds, with no commit logs or diff play-by-play:
   - **What this is:** one sentence on the problem and why it still matters.
   - **Where it's at:** PR or issue link, what is built, rebase or rework
     status, and live CI and review state.
   - **What's left:** one to three bullets on real blockers or remaining work.
   - **Next step:** one concrete action or single decision, recommendation
     first.

## Multi-thread mode

This mode triages many threads across linked T3 environments (for example a
phone sandbox and a laptop sandbox), reconciles them with GitHub and local git,
and turns the result into a small set of decisions instead of a wall of tabs.

### 1. Inventory the threads

List threads from this environment and each linked environment the user names.
For each thread record: ID, project, environment, last activity, status
(working, waiting, blocked, done, unknown), artifacts (PR, issue, branch, head
SHA), the last ask, and whether a worker is still running.

Use the requested time window, defaulting to the past 12 hours for "what
happened recently". Include older unsettled threads when the user asks for
"everything". Skip archived and deleted threads unless asked.

### 2. Correlate with live GitHub and local git

For each thread, resolve its artifacts against live state and note the SHA:

- PR merged, closed, or still open; branch deleted or moved; head advanced.
- Issue closed, still open, or superseded by another issue.
- The same PR or issue referenced by several threads (duplicate work).
- A PR or branch with no thread, or a thread with no artifact (orphans).
- A worker still running on a finding another thread also owns.

### 3. Classify

Give every thread one verdict:

- **ACTIVE:** in progress right now. Leave it alone.
- **CONTINUE:** still needed and owned here. Modernize or hand off.
- **TAKE OVER:** an open finding with no live owner. Convert it to a ticket or
  a worker.
- **DROP:** obsolete, duplicated, or superseded. Close or settle it.
- **SETTLE:** complete and verified. Settle it.
- **BLOCKED:** needs a user decision. Batch it for the questions below.

### 4. Batch grouped decisions and grilling

Group by *decision*, not by thread. Two threads waiting on the same choice are
one question. Present a compact table: decision group, threads, evidence,
options, and your recommendation.

Ask at most one question per group, recommended option first and marked
"(Recommended)". Use the `grilling` skill when the decision frontier is large
or the options depend on each other; otherwise ask directly. Never drip one
question per thread.

### 5. Take over open findings

For each accepted TAKE OVER finding, pick one owner and one artifact:

- **Ticket:** create or append to an issue with the evidence links, the SHA
  checked, acceptance criteria, and what is explicitly out of scope.
- **Worker:** write a brief and launch a worker thread. Start it with a fresh
  context window. The brief carries the goal, evidence, base SHA, boundaries,
  done test, authorization level, and report format.

Credit the original thread and author. Do not start a second worker on a
finding that already has a live owner. Taking over means owning the follow-up
with credit, not silently rewriting someone else's branch.

### 6. Settle completed or superseded threads

Settle a thread only when every artifact is merged or closed and no unhandled
item remains. For threads this task owns, close obsolete PRs and issues with a
reason, notify the teammate when appropriate, clean up resources by handle, then
settle. Leave teammate PRs, shared issues, and user-owned work open and note
them. In T3 Code, unwatch any PR you were watching.

### 7. Receipt

Post one table: thread, verdict, action taken, what remains. Call out
environments you could not reach and threads you deliberately left active.

## Cleanup and safety rules

- Act by handle only. Never kill by port, process name, or pattern.
- `--force-with-lease` against the SHA you actually rebased from, and only on
  this thread's own branches.
- Back up before replacing. Keep user edits and shared data.
- Stop before anything irreversible or outside the authorization above, and
  ask.
