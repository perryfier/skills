# Handoff: example change

Written: 2026-12-15, in the source environment.
Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222

## Source environment

Build host, verified against a seeded local database.

## Target environment

Fresh standalone install with empty state and loopback-only defaults.

## Carries over

Goal, dated decisions, approval scope (local commit only, no publish), and the pinned head above.

## Environment identity

Source: laptop, identity hash aaaa1111. Target: phone, identity hash bbbb2222. Each check cites the identity it ran under.

## Must re-verify in target

- [ ] Seeded-database behaviour: recreate the fixture in the target and re-run the checks.

## Two-way check

Source to target and target to source each exit 0 with matching host-key fingerprints.

## Credential-safe evidence

Commands and redacted results only; credentials referred to by name.

## Owners and drift

One owner per obligation. Digest and config compared across environments: match, no drift.

## Entry verification

Single-entry artifact, verified on the actual target from the built file.

## Fast checks

- node scripts/check-handoff.mjs (this packet) -> exit 0

## Batch review

- Batch 1: the example slice, verdict pass with findings, evidence attached.

## Stale head handling

If the head moves, re-diff old..new, classify each finding still applies, obsoleted, or needs re-review, then re-issue the verdict.

## Next owner

The target-environment owner.
