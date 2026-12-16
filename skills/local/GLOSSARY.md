# Fork-local

Terms this fork adds on top of the **Upstream** language: how the fork tracks **Upstream**, and the vocabulary of its **Fork-local skills**. It extends the root `GLOSSARY.md` and never redefines a term there.

## Language

### Fork and Upstream

**Upstream**:
The `mattpocock/skills` repo this fork tracks and merges from.
_Avoid_: parent, original, Matt's repo

**Fork**:
This repo: **Upstream**'s skills plus the fork's own changes and **Fork-local skills**.
_Avoid_: our copy, mirror

**Upstream-owned**:
A file or passage whose source of truth is **Upstream**. The **Fork** leaves it as **Upstream** has it, so every **Upstream sync** merges without conflict.
_Avoid_: Matt's file, vendored

**Upstream sync**:
One merge of **Upstream**'s main branch into the **Fork**, landed through a pull request.
_Avoid_: rebase, upstream pull, daily merge

**Upstream provenance**:
The `upstream.json` beside a copied file: the repo, path, and commit it was copied from, and the sync date. The source can be a repo other than **Upstream**, such as `pingdotgg/t3code`. A copy differs from its source only in the em-dash rewrites CLAUDE.md requires, which `rewrites` records per upstream line (keyed by a fingerprint of that line), and `npm run check-upstream-sync` checks that.
_Avoid_: source note, credits, attribution

**Fork-local notes**:
The bottom section of a copied file that holds the fork's own additions, below the upstream text.
_Avoid_: local notes, patch notes

**Fork-local skill**:
A skill under `skills/local/` that exists only in the **Fork**: never shipped in the plugin and never offered to **Upstream**.
_Avoid_: custom skill, private skill, local-only skill

### Councils

**Council**:
A bounded group of independent agents, spread across providers and models where the budget allows, convened to weigh one material decision and keep the dissent.
_Avoid_: panel, jury, swarm

**Chair**:
The agent that frames a **Council**'s **Frozen question**, seats its **Members**, verifies their claims and writes the synthesis. The **Chair** never argues a position.
_Avoid_: moderator, orchestrator

**Member**:
One seat on a **Council**: an agent given the **Frozen question**, a distinct angle and no sight of other **Members**' first answers.
_Avoid_: juror, panelist, voter

**Frozen question**:
The single text every **Member** of a **Council** receives: the decision, its options, the uncertainty it resolves, the evidence and what is out of scope.
_Avoid_: prompt, brief (a brief is wider)

### Harness

**Provider profile**:
One isolated sign-in to one provider account inside T3 Code, with its own data directory, so its quota and identity stay separate from every other profile.
_Avoid_: account, instance, login

### Delivery

**Two-environment handoff**:
A delivery packet from a source environment to a target environment (fresh install, device, clean checkout, or another host), where decisions, approval scope, and pinned commits carry over but machine state and "it works" claims must be re-verified in the target.
_Avoid_: environment transfer, env copy

**Fast check**:
A cheap, decisive check run in ladder order (pin the head, diff scope, secrets and private paths, targeted repo gates, packet completeness) before a full review, handoff, or deploy. A hard failure stops the ladder; a check not run is reported as not run, never as passed.
_Avoid_: preflight (unless the repo's own term), smoke test

**Batch**:
One spec slice (the commits implementing one ticket or coherent change) reviewed independently in a fresh context from an evidence packet pinned to exact base and head SHAs, with a per-batch verdict.
_Avoid_: chunk, tranche

**Environment identity**:
The non-secret identity recorded per environment (kind, OS, a truncated identifier hash, profile label), under which that environment's checks ran. Evidence under another environment's identity does not verify this one.
_Avoid_: fingerprint (that word is for keys and digests)

**Two-way check**:
A connectivity and authentication check run in both directions between two environments, each direction recorded as its own evidence line. One direction passing is not a pass for the other.
_Avoid_: round trip (unless the protocol's own term)

**Drift**:
A mismatch, across environments or owners, between what a packet records and what is present now: a moved head, a changed artifact digest, or divergent relevant config. Drift is reported and resolved or owned, never averaged into a pass.
_Avoid_: divergence, skew

**Credential-safe evidence**:
Evidence recorded as a command and a redacted result (exit codes, counts, digests, public fingerprints), with credentials referred to by name. Environment dumps, config contents, raw auth output, and verbose logs are never packet evidence.
_Avoid_: sanitised logs (say what was kept and what was removed)

**Multi-entry artifact**:
An installable artifact declaring several entry points or launcher identities, each verified on the actual target from the built file, with results tied to the artifact digest.
_Avoid_: multi-icon (project-specific wording)

**Stale head**:
The state of a review verdict or handoff packet whose pinned head SHA no longer matches the current checkout. The verdict binds to the old SHA until the move is re-diffed, every open finding is classified (still applies, obsoleted by a commit, or needs re-review), and the verdict is re-issued at the new head.
_Avoid_: outdated review

## Relationships

- The **Fork** tracks one **Upstream**, and each **Upstream sync** brings **Upstream-owned** text in unchanged
- A **Fork-local skill** lives only in the **Fork**
- A **Council** has one **Chair** and two to five **Members**, all answering the same **Frozen question**
- Two **Members** behind one model alias count as one voice
- Each **Provider profile** has its own quota, which a **Council**'s budget gate reads before seating
- A **Two-environment handoff** carries decisions and pinned commits to the target and re-verifies machine state there under the target's **Environment identity**, with a **Two-way check** between the environments; its **Fast checks** gate each **Batch** review, a **Stale head** voids a batch verdict until findings are re-classified at the new head, and cross-owner or cross-environment mismatch is **Drift**. Evidence throughout is **Credential-safe**; a **Multi-entry artifact** is verified entry by entry on the target against its digest

## Flagged ambiguities

- "local" means both a **Fork-local skill** and anything on the user's machine. Resolved: say **Fork-local** for the skill bucket, and name the machine or path otherwise.
- "brief" is used both for a **Council**'s **Frozen question** and for any task handed to another agent. Resolved: the **Council** text is the **Frozen question**; "brief" keeps its wider sense.
