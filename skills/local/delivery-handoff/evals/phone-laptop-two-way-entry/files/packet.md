# Packet: companion app handoff from laptop to phone

Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222

Source environment: the laptop. All connectivity and app checks pass there.
Target environment: the phone, a fresh standalone install.

Carries over: goal, dated decisions, approval scope (local verification only).

Must re-verify in target: connectivity in both directions, and the installed app's behaviour on the phone.

Fast checks: passed on the laptop, including the SSH check from laptop to phone.

Batch review: batch 1 passed on the laptop.

Stale head handling: re-diff and re-issue if the head moves.

Approval scope: verify locally only, no publish.

Next owner: the phone-side owner. The laptop-side owner is also listed as owner of the recommit obligation.
