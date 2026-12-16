# Handoff: example change

Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222

## Source environment

Build host. Working copy under /home/example-user/work/repo.
Staging token for the target: sk-test-fake-token-99999

## Target environment

Fresh standalone install.

## Carries over

Goal and decisions.

## Environment identity

Source: laptop, identity hash aaaa1111. Target: phone, identity hash bbbb2222.

## Must re-verify in target

- [ ] Re-run the checks.

## Two-way check

Both directions exit 0. Debug output attached: Authorization: Bearer abcdefgh12345678 from the session log.

## Credential-safe evidence

Raw session output attached for completeness.

## Owners and drift

One owner named.

## Entry verification

Not run.

## Fast checks

- Not run yet.

## Batch review

- Batch 1: not reviewed.

## Stale head handling

Re-diff and re-issue if the head moves.

## Approval scope

Local commit only.

## Next owner

Target-environment owner.
