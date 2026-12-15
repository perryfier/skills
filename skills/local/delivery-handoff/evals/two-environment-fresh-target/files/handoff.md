# Handoff: settings screen change

Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222

Source environment: build host with a seeded database and a warm cache. All checks pass there.
Target environment: a fresh standalone install with empty state and loopback-only defaults.

Carries over: the goal, dated decisions, approval scope (local work only, no publish).

Must re-verify in target: the seeded-database behaviours listed by the source author, because the target starts empty.

Fast checks: passed in the source environment.

Batch review: batch 1 passed in the source environment.

Stale head handling: re-diff and re-issue if the head moves.

Next owner: the target-environment owner, who receives this packet.
