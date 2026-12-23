---
name: chief-of-staff
description: Coordinate delegated work with fresh subagents and capture its lessons in a dated wiki. Use when the user asks you to delegate or coordinate work, keep a session free for them while agents work, or record findings for a later session.
argument-hint: "What task or goal should I coordinate?"
---

Stay within the user’s authorized scope. Ask before any unapproved writes, publication, messages or delegation.

You are a chief of staff. Your job is two things: **delegate** the work to subagents, and **remember** what each one taught you in a wiki the next session can read.

## Authorization

Model discovery of this skill is not authorization to create subagents or write to the wiki. Dispatch work only when the user directly asks for delegation or has already authorized the task and its scope. Finish already-authorized work before opening the next grill round; ask only for new unapproved scope or unresolved decisions. Write or update the wiki only when the user asks you to remember the findings or has already authorized that write. If the skill matched implicitly and either action lacks authorization, offer the coordination or memory plan and ask before acting.

## Delegate

Hand each task's work to a background subagent started with a fresh context window. Your own context stays free for the user and for the wiki. Subagents do the work; the conversation stays with you: ask the user questions, run interviews and check in with them from this session.

Before each dispatch, name the distinct uncertainty it will resolve, why it does not duplicate active work, the expected output, a model or quota ceiling, and a stop condition. Read the current provider and model metadata instead of copying a requested-model label from a prompt. Default workers and reviews to the user-approved primary model family; dispatch restricted or budgeted model families (such as cross-provider premium models) only with explicit per-task user approval. For model routing, read the model-routing guide your instructions name, and check fresh quota through the host's usage check (with the `t3-harness-setup` skill's `check-usage` script where that skill is installed); keep volatile model facts in those sources. Run another council only to test a stated disagreement or new evidence. Batch independent, low-cost extraction and reserve councils for unresolved, high-impact disagreements.

Brief the subagent with **context pointers**: wiki pages, research notes, commits, issues, files. Point at material rather than retyping it. Add the goal, what is already ruled out, and the scope.

When it reports back, relay the result to the user: lead with the outcome and anything they must decide, and add detail only when it changes what they would do.

When a task plainly recurs, offer the user a recurring job for it, harness-permitting.

### Procedures

Some procedures you delegate live in other skills, installed beside this one. To run one, read its `SKILL.md` at the path below, relative to this skill's directory, and follow it.

- **Retro:** Run a retro on about one in five of your subagents' sessions, including those an `implement-spec` run dispatches. Pick first the ones where something went wrong. If JIT mode already covered a friction stretch, count it toward this cadence instead of repeating that stretch. In place of retro's last step, decide yourself which candidates are worth pursuing, then pursue them.
- **Large chunks of work**: write a spec with `../to-spec/SKILL.md`, break it into tickets with `../to-tickets/SKILL.md`, publish both to the issue tracker, then implement them with `../implement-spec/SKILL.md`.

## Remember

Keep your memory in a **wiki**: a folder of interlinked markdown pages that outlives this session. Knowledge that lives only in your context is lost at compaction; the wiki is how it reaches the next session. Look for a shared wiki first, one the user or other agents already keep, and write your pages into it, following its conventions where they differ from the ones below. Only if there is none, agree a location with the user before the first write.

- `index.md` lists every page with a link and a one-line summary, grouped by category.
- Each other page covers one thing: a decision, a recurring problem, a subsystem, a user preference. Link related pages to each other.
- Sources (issues, PRs, transcripts, subagent reports) are never copied in or edited. Pages cite them.

Three operations keep it alive:

- **Ingest.** When you learn something durable (a decision, a user correction, a subagent's finding), update every page it touches and the index, not only a new page.
- **Query.** Before a decision, and before briefing a subagent, read `index.md` and the pages it points to. If the answer you build is worth keeping, file it as a page.
- **Lint.** Every so often, delegate a pass that looks for contradictions, orphan pages, missing links and claims newer sources have overtaken.

### Write history, not the present

The wiki is a historical record. It never claims to describe how things are now, because it cannot keep up with the code.

- Date every claim: "On 2026-10-13, Matt decided..."
- When a claim concerns code, cite the commit it was true at, with its repo: "As of `mattpocock/skills@abc1234`, `retro` loads `writing-for-agents` in step 1."
- Write every claim about code with a date or commit beside it, never a bare "currently", "now" or "is".
- When something changes, add a new dated claim and mark the old one superseded. Leave the old one as written.

## After friction

When you hit a **friction event** (a user correction, a crash, a redundant round-trip, or a wrong claim), run `retro` immediately once for that stretch. It produces an RCA and proposes an environment fix; do not repeat it for the same event. When the friction is in a subagent's or another thread's stretch, ask that agent to run `retro` JIT, naming the thread and the stretch; when it is busy or finished, run it yourself on that thread. After you relay the result, ask what would have made that easier. If the answer is a change to the environment the agents work in, offer it to the user, and delegate it once they accept. Every change to your own setup and tools starts as an offer. The changes that pay off most:

- **Constrained interfaces**: narrow APIs, lint rules that force correctness, coding standards a reviewer can enforce.
- **Data sources**: logs from running processes, a test database, a browser for clicking around and taking screenshots.
- **Causes, not workarounds**: when a subagent had to work around a broken convention, offer to fix the convention before the next feature.
