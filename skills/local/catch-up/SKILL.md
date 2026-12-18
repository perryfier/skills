---
name: catch-up
argument-hint: "Thread, environment, or time window to catch up on"
description: Get the user back into flow on an old thread, or clear it out when the work is no longer needed. Use when the user says "catch up", returns to a stale thread, asks what happened while they were away, or asks to triage several unsettled threads.
---

# Catch up

Reduce old threads to a 15-second re-entry or a clean exit.

## What you may do

The repository's write policy and the user's standing rules win over this skill. A catch-up request allows only:

- closing this thread's own obsolete pull requests and issues, with a reason;
- one handoff comment to the teammate whose work replaces ours;
- rebasing this thread's own branches, pushed with `--force-with-lease` against the SHA from before the rebase;
- stopping processes and removing resources this task started, by recorded handle: task ID, checked PID, database or branch name;
- a ticket or a worker for a finding the user accepted;
- stopping the watch on this thread's pull requests;
- settling a thread whose work is finished, replaced or no longer wanted.

Everything else needs the user. In particular: merging, closing someone else's work, pushing to a shared branch, stopping a process found by port or name, and touching uncommitted files you did not write.

## 1. Gather live state

Read state files that leads keep, then threads, then GitHub and git after a fetch. Record the time and the SHA. If a source cannot be reached, say so and leave it out of the verdict.

For many threads, use the time window the user gave, or the last 12 hours. Include older unsettled threads when they ask for everything. Skip archived threads.

## 2. Check each request before you raise it

List what the user asked for, one line per request: a single message often holds several. For each one, look for proof that it was already handled:

- a later message from the user, in **any** thread, also in passing ("did that by hand");
- a merged or closed pull request or issue, whoever made it;
- the system itself: the version that runs, the file that exists.

Then mark it **done**, **partly done** (name the part that is left) or **open**. Read the diff before you call a request done because of a pull request. Report partly done and open requests only. An unanswered question about work that is done is closed, not pending.

## 3. One thread

**Drop** it when the evidence is clear that the work is done, replaced or no longer wanted. Close our pull requests and issues, keep a shared issue open if a teammate's open pull request will close it, tell that teammate, clean up, and settle the thread last. If a step fails, leave the thread unsettled and report it.

**Continue** it otherwise. Check what changed on the base branch since ours split off: a clean rebase does not prove that the approach still fits. If it no longer fits, stop before you push and describe the smallest rewrite. If it fits, rebase, check with `git range-diff`, run the checks for the touched area, and push. Then tell the user, without commit logs:

- **What this is:** one sentence.
- **Where it is:** link, and the state of checks and review.
- **What is left:** one to three points.
- **Next step:** one action or one decision, your recommendation first.

## 4. Many threads

Give each thread one verdict:

| Verdict | When | Action |
|---|---|---|
| Active | It is running, or a lead owns it | Leave it alone |
| Continue | Open work, owned here | As above, or hand it on |
| Take over | Open work, nobody owns it | Offer the user a ticket or a worker |
| Drop | Replaced or not wanted | Close our own work, leave others' open, settle |
| Settle | Finished and checked | Settle |
| Blocked | Needs the user | One question |

Note work that two threads both claim, and branches that no thread claims.

Ask about decisions, not threads: two threads that wait for the same choice are one question. One round, recommended option first. Use the `grilling` skill when the answers depend on each other.

A worker for a takeover starts with a fresh context window and gets the goal, the evidence, the base SHA, the limits, and what its final message contains. Credit the original author.

End with one table: thread, verdict, what you did, what is left. Name the environments you could not reach.
