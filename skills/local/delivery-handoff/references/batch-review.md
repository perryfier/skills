# Independent batch review

Review delivery work in coherent batches, each pinned to exact commits and judged independently, with evidence attached to every finding. This complements the two-axis depth of the `code-review` skill: that skill reviews one diff; this file governs how several slices are batched, handed to reviewers, and kept honest when the head moves.

## Batching

- One batch is one spec slice: the commits implementing one ticket or one coherent change, plus that slice's tests and fixtures.
- Split at slice boundaries. A branch with three slices is three batches, even when one reviewer could read them all in one sitting.
- Order batches by dependency. A later batch is reviewed against a base that includes the earlier batches it builds on; say so in its packet.
- A slice too large to review independently is split before review, not reviewed in bulk under time pressure.

## The evidence packet per batch

The reviewer gets, and nothing else (fresh context, no author's explanation):

- Pinned base and head SHAs, the commit list, and the diff commands.
- The spec slice: the originating ticket or spec section, quoted.
- The standards sources for the repo.
- The fast-check evidence lines for this batch.
- The batch's approval scope: what the author was allowed to change, publish, or close.

## Findings and verdict

Each finding carries: severity, file and line or hunk, the spec line or standard breached, and the evidence behind it (command output, quoted code, or a reproduction). A claim without evidence is labelled a question.

Verdict per batch, one of: `pass`, `pass with findings`, `fail`, `not reviewed`. Findings are fixed in the batch they belong to, then the batch is re-verified against its new head (fast checks, then a focused re-review of the changed hunks) before the verdict is re-issued.

## Stale head

A verdict binds to the pinned head SHA. If the head moves before the verdict is acted on:

1. Record old head, new head, who moved it, and when.
2. Re-diff `git diff <old-head>..<new-head>` and classify every open finding:
   - **still applies**: its hunk is untouched by the move, evidence re-confirmed.
   - **obsoleted by `<commit>`**: the move fixed or removed what the finding described; cite the commit.
   - **needs re-review**: its hunk changed under it; re-review that hunk before any verdict.
3. Re-issue the batch verdict against the new pinned head, citing both SHAs and the classification.
4. Until then the batch is `not reviewed` at the new head, however clean the old verdict was.

The same rule applies to a handoff packet: a packet whose pinned head no longer matches the checkout is a stale packet first and evidence second. Re-pin, re-diff, resend.
