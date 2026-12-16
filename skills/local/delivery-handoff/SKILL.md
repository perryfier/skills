---
name: delivery-handoff
description: Use when handing delivery work between two environments (for example between a phone and a laptop, or a build host and a fresh install, device, or clean checkout), when running fast fail-fast checks before a full review or handoff, or when reviewing work in independent batches pinned to exact commits with evidence and stale-head handling. Also use when a review verdict must survive the head moving under it, when overlapping owners may drift, or when an installable artifact with several entry points must be verified on the real target.
---

# Delivery handoff

Use this skill when work crosses an environment boundary, and before anyone spends a full review, build, or deploy on a change that a two-minute check would stop.

## Two-environment handoff

Name both environments in the packet: the **source environment** (where the work was done and verified) and the **target environment** (where it must work next: fresh install, device, clean checkout, or another host). Fill in the template in [two-environments](references/two-environments.md).

The rule that makes this skill different from a plain handoff: **decisions carry over, machine state does not.**

- **Carries over**: the goal, the user's decisions in their words with dates, the approval scope and side-effect limits, the pinned base and head commits, artifact identity (path or URL plus the commit or digest it was built from), and the open obligations with their next owner.
- **Must be re-verified in the target**: anything that depended on the source environment: seeded or cached state, installed dependencies, local config and credential files, path or OS assumptions, network reachability, and every "it works" claim. A pass in the source environment is evidence about the source environment only.
- **Never carries over**: secrets, tokens, private hostnames and home-directory paths, signed-in profiles, and uncommitted or untracked files unless the packet lists them and the target owner accepts them.

If the target is a fresh or standalone install, say so, and say what its defaults are (for example loopback-only), so the receiver re-verifies from those defaults instead of recreating the source setup.

Device, two-way, and artifact checks between real environments (distinct phone and laptop identity, both-direction connectivity, and verifying a multi-entry installable artifact on the actual target) are in [device-and-artifact](references/device-and-artifact.md). The short forms:

- **Each environment is verified under its own identity.** Record a non-secret identity per environment in the packet (kind, OS, a stable truncated hash of a machine or install identifier). A check that ran under another environment's identity (a phone's claim checked on the laptop, a reused profile, copied keys) is not evidence for this one.
- **Test connectivity and authentication in both directions**, source to target and target to source, each as its own evidence line with its own result. One direction passing says nothing about the other.
- **Every open obligation has exactly one owner.** Before each handoff, list overlapping owners and their scopes, and compare artifact digests and relevant config across environments. A mismatch is **drift**, reported as drift, never rounded up to a pass.
- **Evidence is credential-safe.** Evidence shows the command and a redacted result. Never paste environment dumps, config files, raw authentication output, or verbose connection logs into a packet; refer to credentials by name and prove possession by fingerprints and hashes, which are safe to share.
- **Verify the built artifact, on the actual target.** For an installable artifact, install the built file itself in the target environment (not a build log, not an emulator standing in for a real device), list every declared entry point or launcher identity in it, launch each one, and tie the result to the artifact digest.

## Fast checks

Run the ladder in [fast-checks](references/fast-checks.md) before a batch review, a handoff, or a deploy. Order is cheapest and most decisive first: pin the head, confirm each environment's identity and the two-way check between them, confirm diff scope, scan for secrets and private paths (including in the evidence itself), then run the repo's targeted checks for the touched areas.

- Record each check as evidence: the command, its redacted result, and when it ran. "Checks pass" with no command is not evidence, and neither is a raw log dump.
- A hard failure stops the ladder. Report the failure and stop; do not spend a full review on a packet that already fails, and do not bury a hard failure under later passes.
- A check you cannot run in this environment is reported as **not run**, with the reason. It is never reported as passed.

## Independent batch review

Review in coherent batches, not one undifferentiated branch. The protocol is in [batch-review](references/batch-review.md).

- A **batch** is one spec slice: the commits that implement one ticket or one coherent change, reviewed against that slice's spec. Split a branch at slice boundaries; do not merge unrelated slices into one batch to save a round.
- Every batch is reviewed independently, in a fresh context, from an evidence packet: the pinned base and head SHAs, the spec slice, the standards sources, the fast-check results, and the diff commands. The reviewer writes findings only against that pinned head.
- Each finding carries evidence: file and line or hunk, the spec line or standard it breaches, and the command or output behind it. A finding without evidence is a question, labelled as one.
- The batch verdict is per batch (`pass`, `pass with findings`, `fail`, `not reviewed`). Never roll batch verdicts up into a branch verdict that hides which slice failed.

### Stale head

If the head moves while a review runs, the verdict is bound to the old SHA and is now stale. Do not silently carry it to the new head.

1. Re-pin: record the old head, the new head, and who moved it and when.
2. Re-diff (`git diff <old-head>..<new-head>`), and classify every open finding as **still applies**, **obsoleted by <commit>**, or **needs re-review** (its hunk changed).
3. Re-review only the changed hunks, then re-issue the batch verdict against the new pinned head, citing both SHAs.

A batch whose head moved and was not re-diffed is `not reviewed` at the new head, whatever it scored at the old one.

The same binding applies across owners: if another owner's commits land in this batch's files, or in the target environment, that is drift into the batch. Re-diff, classify the affected findings as for a stale head, and re-issue; two owners must never both hold the same open obligation.

## Packet checker

`scripts/check-handoff.mjs` checks a written packet for the required labels (both environments, environment identity, pinned head, carries over, re-verify list, two-way check, credential-safe evidence, owners and drift, entry verification, fast checks, batch review, stale-head handling, approval scope, next owner) and for secret-like strings, credential-bearing URLs or headers, and private home paths. Run it before handing a packet off:

```
node scripts/check-handoff.mjs <packet.md> [<packet.md> ...]
```

Exit 0 means the packet is complete and clean by these rules. Exit 1 means a listed failure. Exit 2 means usage or a missing file. The checker proves completeness, not correctness: it cannot tell whether a re-verify claim was actually done in the target.

## Boundaries

- This skill prepares and checks delivery packets. It does not publish, push, merge, deploy, or file tracker writes; those need their own approval, and the packet records that approval scope rather than assuming it.
- For the message that carries the packet, use the `communicating` skill. For per-diff standards and spec axes inside one batch, the `code-review` skill applies. For retrieving what was decided earlier, use the `recall` skill.
