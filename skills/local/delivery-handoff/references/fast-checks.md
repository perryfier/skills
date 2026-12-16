# Fast checks

A ladder of cheap, decisive checks that run before an expensive review, handoff, or deploy. Each rung is recorded as evidence. A hard failure stops the ladder.

## The ladder

Run in this order, cheapest and most decisive first:

1. **Pin the head.** `git rev-parse HEAD` and the base ref. Confirm the packet's pinned base and head resolve, and that the checkout you are checking is the one the packet names. A mismatch is a stale packet, not a failed change.
2. **Identity and two-way check.** Confirm each environment is acting under its own recorded identity (see [device-and-artifact](device-and-artifact.md)), and run the connectivity/authentication check in both directions, one evidence line per direction. A one-direction pass, a changed host-key fingerprint, or evidence produced under the wrong identity is a hard failure for any claim that depends on it.
3. **Diff scope and drift.** List the commits (`git log <base>..HEAD --oneline`) and the changed files (`git diff --name-only <base>..HEAD` plus untracked). Every changed file should belong to the spec slice; an unrelated file is a finding now, not a surprise in review. Compare artifact digests and relevant config across environments; a mismatch is drift, reported as drift.
4. **Secrets, private paths, credential-safe evidence.** Scan the diff, the packet, and the evidence you are about to attach for secret-like strings (tokens, private keys, password assignments, credential-bearing URLs or headers) and for private home paths or hostnames. Evidence must be redacted results, never environment dumps, config contents, or raw auth output. Use `scripts/check-handoff.mjs` on the packet; use the repo's own scanner on the diff when one exists. Any hit is a hard failure.
5. **Repo gates for touched areas, and entry verification.** Run the smallest documented checks that cover the touched files: frontmatter and skill checks, lint, and the targeted tests for the changed modules. Prefer the repo's own fast commands over inventing new ones. When the deliverable is an installable artifact, launch every declared entry on the actual target from the built file and record the outcome per entry against its digest (see [device-and-artifact](device-and-artifact.md)).
6. **Packet completeness.** `node scripts/check-handoff.mjs <packet.md>` when a packet exists. Missing labels (target environment, environment identity, two-way check, re-verify list, owners and drift, entry verification, next owner) fail here, while they are still cheap to fix.

## Recording evidence

One line per check: command, result, time.

```
git rev-parse HEAD -> aaaa... (matches packet head) 2026-12-15 09:10
ssh <target-b> hostname (from target-a identity) -> exit 0, fingerprint matches pin 2026-12-15 09:10
ssh <target-a> hostname (from target-b identity) -> exit 0, fingerprint matches pin 2026-12-15 09:11
git diff --name-only <base>..HEAD -> 4 files, all in the slice 2026-12-15 09:11
node scripts/check-handoff.mjs packet.md -> exit 0 2026-12-15 09:11
targeted tests (folder x) -> not run: no test runner in target environment
```

- `not run` always carries its reason, and never counts as a pass.
- A hard failure ends the ladder: report it, fix it or hand it back, then restart from rung 1. Later passes do not soften an earlier hard failure.
- Keep the ladder fast. If a rung regularly takes longer than the review it guards, move it out of the ladder and say so in the packet.
