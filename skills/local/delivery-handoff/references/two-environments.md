# Two environments

A delivery handoff crosses from the environment where work was done to the environment where it must work next. The two environments differ in state, defaults, and trust, so the packet separates what transfers from what must be proven again.

## Packet template

Copy this shape. `scripts/check-handoff.mjs` requires every label below.

```
# Handoff: <outcome>
Written: <date and time, and in which environment>
Pinned head: base <full SHA> .. head <full SHA> on <branch>

## Source environment
- Host kind and OS (no private hostname, no home path):
- State it had: seeded data, caches, installed tools, signed-in profiles:
- What was verified here, and how:

## Target environment
- What it is: fresh install, device, clean checkout, other host:
- Its defaults (for example loopback-only, empty state):
- What must be provided before the work can run there:

## Environment identity
- Source: <kind, OS, truncated identifier hash, profile label> (see device-and-artifact.md)
- Target: <kind, OS, truncated identifier hash, profile label>
- Each check below cites the identity it ran under. A reused source identity in the target is stated here, or the claim is two-environment:
- Two-way check: source to target <command> -> <exit, fingerprint match, when>; target to source <command> -> <exit, fingerprint match, when>; or not applicable by default / not run, with reason.

## Carries over
- Goal and decisions (user's words, dated):
- Approval scope and side-effect limits (what may change, publish, close, deploy):
- Pinned head above, and artifact identity if any (path or URL plus commit or digest):
- Open obligations, each with its next owner:

## Must re-verify in target
- [ ] <claim from the source environment> : how to re-check it here
- [ ] uncommitted or untracked files the target needs, listed by name, or "none"

## Credential-safe evidence
- Evidence lines show commands and redacted results only: no environment dumps, config contents, raw auth output, verbose logs, embedded-credential URLs, or secret values. Credentials are referred to by name; possession is proven by fingerprints and digests.

## Owners and drift
- <owner>: <scope>, pinned head <SHA>, last verified <when>. Every open obligation below has exactly one of these owners.
- Drift check (<when>): artifact digest and relevant config compared across environments -> <match, or the mismatch cited as drift with its owner>

## Entry verification
- Artifact <path or URL>, digest <digest>, installed in the target from the built file.
- Declared entries: <label -> declared behaviour>, one line per entry. Launched on the target: <label -> what actually opened>; or "single-entry artifact" / "not run, with reason".

## Fast checks
- <command under identity X> -> <pass, fail, or not run, with reason> (<time>)

## Batch review
- Batch <n>: <spec slice>, base <SHA> .. head <SHA>, verdict <...>, evidence <...>

## Stale head handling
- If the head moves after review: re-diff old..new, classify each finding
  (still applies, obsoleted by <commit>, needs re-review), re-issue the verdict.
```

## Carry over, or re-verify

| Kind of fact | Treatment |
| --- | --- |
| User decision, approval scope, goal | Carries over, with its date and decider |
| Pinned base and head SHAs, artifact digest | Carries over, and is re-checked in the target (`git rev-parse HEAD`, digest compare) |
| Test and check results from the source | Carries over as history; the load-bearing ones are re-run in the target |
| Seeded data, caches, local config files, installed tools | Re-verify: recreate or re-check in the target from its defaults |
| "It works" claims, performance, network reachability | Re-verify in the target; a source pass says nothing about the target |
| Secrets, tokens, signed-in profiles, private hostnames, home paths | Never carries over. The target gets its own, through its own secret store |
| Uncommitted or untracked files | Named explicitly or treated as absent in the target |

## On resume in the target

1. Re-read the latest user request before the packet; the packet is a snapshot, the request is current.
2. Re-check the pinned head against the target checkout. A mismatch is a stale packet: run the stale-head steps in [batch-review](batch-review.md) before acting on any verdict in it.
3. Work the re-verify list before building on the work. Mark each item done only with evidence produced in the target, under the target's own identity.
4. Keep the approval scope from the packet. Work the packet author proposed but did not do is proposed work, not completed side effects.
5. Re-run the owners-and-drift comparison: heads, digests, and config in both environments. A moved head or changed digest is drift or a stale packet; follow [batch-review](batch-review.md) before acting on any verdict.
