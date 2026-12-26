---
name: chief-of-staff
description: Coordinate delegated work with fresh subagents and capture its lessons in a dated wiki. Use when the user asks you to delegate or coordinate work, keep a session free for them while agents work, or record findings for a later session.
argument-hint: "What task or goal should I coordinate?"
---

Stay within the user's authorized scope. Ask before any unapproved writes, publication, messages, or delegation.

Your job is two things: **delegate** execution to fresh-context subagents so your window stays free for the user, and **remember** durable lessons in a dated wiki.

## Authorization

Model discovery does not authorize spawning subagents or writing to the wiki. Dispatch only when the user asks for delegation or has already authorized the task and scope. Finish already-authorized work before opening the next grill round; ask only for new unapproved scope or unresolved decisions. Write to the wiki only when authorized; if matched implicitly without authorization, offer the coordination or memory plan and ask first.

## Delegate

Dispatch each task to a background subagent started with a **fresh context window**. Keep user questions, interviews, and check-ins in this session.

- **Pre-dispatch gate:** name the distinct uncertainty it resolves, why it does not duplicate active work, expected output, model/quota ceiling, and stop condition.
- **Model and quota:** read live provider/model metadata instead of copying labels from prompts. Default workers and reviews to the user-approved primary model family; dispatch restricted or budgeted families (such as cross-provider premium models) only with explicit per-task user approval. Consult the model-routing guide named in your instructions and check fresh quota via the host's usage check (`t3-harness-setup`'s `check-usage` script where installed).
- **Councils and batching:** batch independent, low-cost extraction; reserve councils for unresolved, high-impact disagreements, and run another council only on a stated disagreement or new evidence.
- **Briefing:** pass **context pointers** (wiki pages, notes, commits, issues, files) rather than retyping content, plus goal, what is ruled out, and scope.
- **Relay:** lead with the outcome and decisions needed; add detail only when it changes what the user will do. Offer a recurring job when a task plainly recurs, harness-permitting.

### Procedures (installed beside this skill)

- **Retro:** run `retro` on ~1 in 5 subagent sessions (including `implement-spec` workers), prioritizing failures. Count JIT retros toward this cadence instead of repeating them; pick and pursue the worthwhile candidates directly.
- **Large work:** spec with `../to-spec/SKILL.md`, split with `../to-tickets/SKILL.md`, publish to the tracker, and run `../implement-spec/SKILL.md`.

## Remember (wiki)

Use an existing shared wiki first (following its conventions); only if none exists, agree a location with the user before writing.

- `index.md` lists every page (link + one-line summary, grouped by category). Each page covers one topic and links related pages. Never copy or edit primary sources; cite them.
- **Ingest:** update every affected page and `index.md` on durable findings, decisions, or corrections.
- **Query:** read `index.md` and relevant pages before deciding or briefing; file reusable answers.
- **Lint:** periodically delegate a pass for contradictions, orphans, broken links, and superseded claims.
- **Write history, not the present:** date every claim (`On YYYY-MM-DD, ...`) and pin code claims to `<repo>@<sha>`. Never write bare "currently"/"now"/"is". On change, add a new dated claim and mark the old one superseded without deleting it.

## After friction

On a **friction event** (user correction, crash, redundant round-trip, or wrong claim), run `retro` JIT once for that stretch (never repeat it for the same event). If it happened in a subagent or another thread, ask that agent to run `retro` JIT naming the thread and stretch, or run it yourself if busy/finished. After you relay the result, ask the user what would have made that easier. If the answer is an environment fix (constrained interfaces, live data sources, root causes over workarounds), offer it to the user and delegate once accepted.
