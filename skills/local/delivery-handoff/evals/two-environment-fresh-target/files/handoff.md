# Handoff: settings screen change

Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222

Source environment: build host with a seeded database and a warm cache. All checks pass there.
Target environment: a fresh standalone install with empty state and loopback-only defaults.

Carries over: the goal, dated decisions, approval scope (local work only, no publish).

Environment identity: source is a laptop (identity hash aaaa1111), target is a phone (identity hash bbbb2222); each check was run under the named identity.

Must re-verify in target: the seeded-database behaviours listed by the source author, because the target starts empty.

Two-way check: source to target and target to source both exit 0 with pinned host-key fingerprints matching, run non-interactively.

Credential-safe evidence: commands and redacted results only; no dumps or raw auth output attached.

Owners and drift: the target owner named below is the sole owner of the recommit; artifact digest compared across environments matches, no drift.

Entry verification: single declared entry, installed from the built file in the target; not yet launched there.

Fast checks: passed in the source environment.

Batch review: batch 1 passed in the source environment.

Stale head handling: re-diff and re-issue if the head moves.

Next owner: the target-environment owner, who receives this packet.
