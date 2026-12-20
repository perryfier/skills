---
name: ask-matt
description: "Recommend a skill or workflow when the user asks which skills fit their situation."
argument-hint: "What are you trying to do?"
---

# Ask Matt

You don't remember every skill, so ask.

Before stating what a skill does or recommending a step be skipped, read that skill's SKILL.md: the summaries here are for orientation only.

A **flow** is a path through the skills. Most paths run along one **main flow**, and three **on-ramps** merge onto it. Everything else is standalone, or a vocabulary layer that runs underneath.

## The main flow: idea → ship

The route most work travels. You have an idea and want it built.

1. **`/grilling`** sharpens the idea by interview. Start here whenever you are **working in a working directory**, in its with-docs mode: it's stateful, retaining what it learns in `GLOSSARY.md` and ADRs. (No working directory? Use plain `/grilling` instead, covered under Standalone: the same interview with nothing saved, which is strictly the better one whenever a repo is there to leave a paper trail in.)
2. **Branch: can you settle every question in conversation?** If a question needs a runnable answer (state, business logic, a UI you have to see), detour through a prototype, bridged by **`/handoff`** in both directions (a prototype lives in its own directory, which is exactly what `/handoff` is for; see Phase boundaries):
   - **`/handoff`** out, then open a fresh session against that file,
   - **`/prototype`** to answer the question with throwaway code,
   - **`/handoff`** back what you learned, and reference it from the original idea thread.
3. **Branch: is this a multi-session build?**
   - **Yes** → **`/to-spec`** (turn the thread into a spec), then **`/to-tickets`** to split it into tracer-bullet tickets, each declaring its **blocking edges**. Then work the tickets one of two ways:
     - **`/implement`** per ticket, **`/clear`ing context between each one**. On a local tracker that's one file per ticket under `.scratch/<feature>/issues/`, worked blockers-first by hand; on a real tracker the edges become native blocking links, so any ticket whose blockers are done can be grabbed. Each run needs only its ticket and the spec, so the last one's context is disposable.
     - **`/implement-spec`** for the whole spec in one run. It reads the tickets as a **task graph**, runs implementer subagents across the ready **frontier** in parallel, and lands everything on one **integration branch**. Reach for it when you'd rather orchestrate the build than drive each ticket yourself.
   - **No** → **`/implement`** right here, in the same context window.

   Either way, the code gets built by driving **`/tdd`** (one red-green slice at a time) and closes out with **`/code-review`**, a two-axis review (Standards + Spec) of the diff. `/implement` runs both per ticket; `/implement-spec`'s implementers each drive `/tdd`, and it runs one `/code-review` over the integration branch. Reach for **`/tdd`** on its own when you just want to build a concrete behaviour test-first without a full spec, and **`/code-review`** on its own whenever you want to review a branch or PR against a fixed point.

   When the work goes up as a pull request, **`/pr`** shapes the body: the smallest visual that shows the change, before/after evidence that it works, and a one-way or two-way door call. It's model-invoked, so the agent reaches for it whenever it writes a PR.

4. **`/retro`** closes the loop. After a user correction, crash, redundant round-trip, or wrong claim, it runs once immediately in JIT mode, scoped to that stretch, and returns an RCA. At the end of a build, it can also review the session or, when asked, a T3 root thread and relevant child threads. It checks user asks against final results, then suggests changes to the agent's **environment**, not the code: navigation pointers, automated checks, the coding standards `/code-review` enforces, steering files, tooling. Mechanical mistakes become deterministic checks; judgement calls become coding standards. The next build then starts from a better environment.

### Context hygiene

Keep steps 1–3 in **one unbroken context window** (don't compact or clear until after `/to-tickets`) so the grilling, spec, and tickets all build on the same thinking. Each `/implement` then starts fresh, working from the ticket and its spec. JIT retro runs in the stretch where friction occurred. Run a session retro before you clear; after clearing, point it at that session's log instead.

A prior answer or recommendation is not approval for a new side effect. Carry the user's explicit choices and unresolved questions separately. For a current inventory, inspect the live project or thread state and date any historical report you rely on.

The limit on this is the **[smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone)**: the window (~150k tokens on state-of-the-art models) within which the model still reasons sharply. If a session approaches it before `/to-tickets`, don't push on degraded; `/compact` at the nearest phase boundary and carry on (see Phase boundaries).

## On-ramps

A starting situation that generates work, then merges onto the main flow.

- **Bugs and requests piling up** → **`/triage`**. It moves issues through triage roles and produces agent-ready issues, which **`/implement`** later picks up.

  Triage is only for issues **you didn't create**: bug reports, incoming feature requests, anything that arrives raw. Tickets that `/to-tickets` produced are already agent-ready, so **don't triage them**.

- **Something's broken** → **`/diagnosing-bugs`**. For the hard ones: the bug that resists a first glance, the intermittent flake, the regression that crept in between two known-good states. It refuses to theorise until it has a **tight feedback loop** (one command that already goes red on *this* bug), then fixes with a regression test. A crash or wrong claim triggers a JIT `/retro` on that stretch. After the bug fix, use session retro for any remaining lessons; where the real finding is that there's no good seam to lock it down, that's a job for **`/improve-codebase-architecture`**.

- **A huge, foggy effort: a greenfield project or a huge feature build, too big for one session** → **`/wayfinder`**, the most cognitively demanding flow here. When the way from here to the destination isn't visible yet, it charts a **shared map** of **decision tickets** on the issue tracker and resolves them one at a time, producing **decisions, not deliverables**, until the fog is pushed back and the way is clear. Where **`/grilling`** sharpens an idea you can hold in one session, wayfinder is for the idea you can't, and it's slower and denser, so save it for exactly that, never a well-scoped feature.

  When the map clears, **it hands off, it doesn't build**: merge onto the main flow at **`/to-spec`**, which collapses the map's linked decisions into a buildable plan, then `/to-tickets` and `/implement` as usual. Looping the map straight into `/implement` skips that collapse and throws the linked detail away, so go straight to `/implement` only when the effort turned out genuinely small.

## Codebase health

Not feature work, just upkeep.

- **`/improve-codebase-architecture`** runs whenever you have a spare moment to keep the codebase good for agents to operate in. It surfaces **deepening opportunities**; picking one _generates an idea_ you can take into the main flow at `/grilling`. It's the survey that finds the candidates; **`/codebase-design`** (below) is the bench you design the chosen one on.

## Vocabulary underneath

Two model-invoked references that run *beneath* the other skills, each the single source of truth for its vocabulary. Reach for them directly when the **words**, not the process, are the problem; or let the skills above pull them in.

- **`/domain-modeling`**: sharpen the project's *domain* language: challenge a fuzzy term, resolve an overloaded word ("account" doing three jobs), record a hard-to-reverse decision as an ADR. It's the active discipline `/grilling` drives to keep `GLOSSARY.md` a clean glossary.
- **`/codebase-design`** is the deep-module vocabulary (module, interface, depth, seam, adapter, leverage, locality) for designing a module's *shape*: a lot of behaviour behind a small interface at a clean seam. `/tdd` and `/improve-codebase-architecture` both speak it.

## Phase boundaries

A **phase** is a chunk of work inside a session: the grilling, the implementation, the QA. At the **boundary** between two of them you have five options, and picking between them is the fuzziest decision in this whole map:

- **Continue**: stay put. Costs nothing, loses nothing.
- **`/clear`**: empty the window, when nothing here matters to what's next.
- **`/handoff`** hands a tailored summary to a **new harness or provider**, a **new directory**, a **colleague**, or a side task forked **mid-phase**. In T3, whenever a thread will receive the handoff (this one or another, on any provider), continuation mode delivers it inline and writes no file: an existing thread on its current provider gets a queued `t3_thread_send` with `freshContext: true`, and a different provider launches a new thread via `t3_thread_launch`. Portable file mode is only for a destination no T3 thread reaches. This is a curated alternative to `/compact`.
- **Subagent**: send a tightly-scoped task to its own window and get a report back.
- **`/compact`** compresses this context and seeds a fresh session with it. The **default**, at the bottom of the tree rather than the first reach.

Read [PHASE-BOUNDARIES.md](PHASE-BOUNDARIES.md) for the ordered tree: the five questions, the reasoning behind each branch, and why the primary-source cost makes **Continue** the one to rule out first. Make the decision **at** a boundary; mid-phase, continue or split the rest into subagents.

## Standalone

Off the main flow entirely.

- **`/grilling`** is the interview primitive itself: rounds, the frontier, facts are the agent's job and decisions are yours. Run it plain when you are **not working in a working directory** (sharpening a plan, a design, a piece of writing, anything with no repo under it): it saves nothing locally and builds no `GLOSSARY.md`. In a working directory, run its with-docs mode instead: same interview, plus a paper trail, so it is strictly the better one there. `/triage`, `/wayfinder` and `/improve-codebase-architecture` all run it internally.
- **`/prototype`** is a small, throwaway program that answers one design question: does this state model feel right, or what should this UI look like. Throwaway is a constraint on how the code is written, not a promise to destroy it: the answer folds into the real code, and the prototype itself is kept as a **primary source** on a `prototype/<name>` branch out of main, pointed at from the implementation issue. It's the detour in step 2 of the main flow, but reach for it any time a design question is hard to settle on paper.
- **`/research`**: delegate reading legwork to a **background agent**: it investigates a question against **primary sources**, then leaves a cited Markdown file in the repo. Keep working while it reads. The file it produces is something to take *into* the main flow at `/grilling`, since research feeds the thinking rather than replacing it.
- **`/to-questionnaire`** comes in when the thing blocking you isn't in your head or the codebase but in **someone else's**, and it writes them a questionnaire to fill in. It's the inverse of `/grilling`: instead of interviewing you about the subject, it interviews you about the **send** (who it's going to, what you need back) and aims the questions at the gap. What comes back is material for `/grilling` or `/to-spec`.
- **`/wizard`** is for the steps only a **human** can take: provisioning infrastructure, setting up credentials or CI secrets, clicking through an unfamiliar third-party dashboard, running a one-off migration or cutover. It generates an interactive bash script that opens each URL, captures each value, and writes it into `.env` and GitHub secrets, so the procedure stops being something you re-explain to an agent every time. Model-invoked, so the agent reaches for it the moment it hits a wall only you can pass. If the agent could just do it itself, it should; this is for where a human is genuinely in the loop.
- **`/grilling` (re-pitch mode)** is the corrective for a message that didn't land. Use it mid-conversation, inside any other skill, and the agent re-pitches what it just said with the context you were missing, in plain English, using the `GLOSSARY.md` vocabulary. It works after the fact; `/grilling` in with-docs mode is the upfront cure, because a shared language agreed early is what stops the jargon arriving at all.
- **`/teach`**: learn a concept over multiple sessions, using the current directory as a stateful workspace.
- **`/writing-for-agents`** is the reference for writing documents agents consume: skills, AGENTS.md, pointed-at docs.

## Precondition

**`/setup-matt-pocock-skills`**: run before your first engineering flow to configure the issue tracker, triage labels, and doc layout the other skills assume. Custom issue trackers also work.

## Fork-local skills

These optional skills are available in this distribution. Check the installed skills before choosing one.

- **`/be-ambitious`** offers up to three grounded ways to get a bigger or better version of the same outcome, each with value, cost, risk and a cheap reversible first check, plus a skeptical counterpoint, then asks you to pick (keeping the original scope is always a choice). It proposes only. Model-invoked at a phase boundary: when you ask to think bigger, before a plan or spec is finalized, or when a finished task leaves only a small next step. Deep decision trees go to `/grilling`, multi-session fog to `/wayfinder`, writing the chosen plan down to `/to-spec`.
- **`/t3-harness-setup`** sets up isolated T3 Code provider profiles (Claude, Codex, Antigravity, Kiro, Copilot) and audits them: `check-usage` reports remaining quota per profile, `check-accounts` confirms each profile is a distinct account, and `check-health` checks local harness configuration and credential file modes. Reach for it before a fan-out across providers, or when adding or signing in a profile.
- **`/t3-workflows`** teaches you to author, edit, run, and debug durable T3 Code workflows. Reach for it when building multi-step automation that must survive restarts, or when inspecting and managing workflow runs. For a single prompt on a timer, use a scheduled task instead.
- **`/council`** convenes 3 to 5 independent agents, across providers and models where the budget allows, on one material decision with live disagreement or high stakes. Where `t3-harness-setup` is installed, it checks usage with it before any fan-out, collects independent positions, runs at most one anonymised critique round, and hands back a synthesis that keeps the dissent and leaves the decision to you. Reach for it over `/research` when the facts are known but the judgement is contested; one council per decision unless new evidence arrives.
- Use the labels and approval rules defined by the current project.
- **`/communicating`** gives shared rules and references for messages between agents and people. Reach for it when writing a report, brief, RCA, response, or analysis for another person or agent, choosing how to deliver a message to another agent, or starting a skill in another agent's thread.
- **`/recall`** checks previous decisions against dated evidence. Follow the host’s retention and privacy settings before saving anything.
- **`/delivery-handoff`** prepares delivery work that crosses an environment boundary (phone to laptop, build host to fresh install, device, or clean checkout): a pinned-head packet where decisions carry over and machine state is re-verified in the target, a fast fail-fast check ladder before full review, and independent batch reviews whose findings are re-classified when the head moves; it also covers distinct device identity with two-way checks, overlapping-owner drift, credential-safe evidence, and verifying every entry of an installable artifact on the actual target. Reach for it when a handoff or review verdict must survive a target change or a stale head; message shaping stays with `/communicating`, prior decisions with `/recall`, and single-diff axes with `/code-review`.
- **`/catch-up`** re-enters an old thread or clears it out, and triages many unsettled threads across linked T3 environments. Single-thread mode either drops the work (close your own PRs and issues, notify the teammate, clean up by handle, settle) or continues it (modernize and rebase, then a 15-second ELI5). Multi-thread mode correlates threads with live GitHub and local git, batches grouped decisions, and turns open findings into tickets or workers. The host's safeguards, shadow-merge rules, and owner-approval requirements always win: it never merges a PR or closes a teammate's work. Reach for it when returning to stale work or deciding what to do with a pile of half-finished threads.
- **`/chief-of-staff`** coordinates work through fresh subagents and keeps dated lessons in a wiki. Reach for it when the user asks to delegate or coordinate work, or to retain findings for later sessions. A match alone does not authorize dispatch or wiki writes; ask before either action without existing authorization. `/ea` is upstream's version of the same idea, with a wiki for memory.
- **`/grilling`** asks the user to resolve decisions. When the user is away, use only delegation authority they have already granted.
- **Recall auto-use.** `/grilling` calls `/recall` before it recommends on a decision that was inherited, deferred or cancelled earlier. `/wayfinder` reaches `/recall` through `/grilling` when it resolves a decision ticket. `/to-tickets`, `/implement` and `/tdd` rely on the spec and the ticket they receive, so the spec must carry every decision they need.
