# Device identity, two-way checks, and artifact verification

When the two environments are real, distinct machines (for example a phone and a laptop), or the deliverable is an installable artifact, the generic packet needs three more disciplines. All examples here are portable shapes; project names, hostnames, device names, and key paths belong in the project packet, never in this skill.

## Distinct environment identity

A phone and a laptop are different environments even when the same person, account, or profile touches both.

- Record one identity block per environment in the packet:
  - kind (laptop, phone, host, clean checkout), OS and version;
  - a stable, non-secret identifier: a truncated hash of a machine or install identifier, or a device model plus a hashed serial. Never the raw serial, and never a credential;
  - the account or profile name in use, by label only.
- Every check result cites the identity it ran under. A result produced under the laptop's identity is not evidence about the phone, however plausible it looks.
- Reusing the source identity in the target (copied keys, copied signed-in profile, shared home directory) voids the two-environment claim: say so in the packet, or re-verify under the target's own identity.

## Two-way check

Connectivity and authentication are directional. Test both, and record each direction as its own evidence line.

For SSH-shaped checks (adapt the transport, keep the discipline):

```
second-env -> first-env : ssh -o BatchMode=yes -o ConnectTimeout=5 <target> hostname -> exit 0, host-key fingerprint matches the pinned one (<when>)
first-env -> second-env : ssh -o BatchMode=yes -o ConnectTimeout=5 <target> hostname -> exit 0, host-key fingerprint matches the pinned one (<when>)
```

- Use non-interactive mode so a password prompt can never hang the check or leak into evidence.
- Pin host keys. A changed host-key fingerprint is drift (or a replaced machine), not a pass to wave through; re-pin only after the owner confirms the new key out of band.
- One direction passing while the other fails is a finding with a named direction, not a partial pass. Common asymmetries: firewall or loopback-only defaults on one side, keys authorised in one direction only.
- If the target's defaults make it unreachable by design (for example loopback-only), the two-way result is "not applicable by default, verified at <the bound interface>" or "not run, with reason". It is never silently dropped from the packet.

## Overlapping owners and drift

Several owners can share a workstream without sharing obligations.

- Name every owner whose work touches the packet, their scope, their pinned head, and when they last verified it.
- Each open obligation has exactly one owner. Two owners named on one obligation is a packet defect; resolve it before handoff.
- Before handing off, compare across the environments: artifact digest, installed version, and the relevant config values (by name and hash or redacted value). Report any mismatch as **drift** with both values/digests cited. Drift is resolved or handed to its owner; it is never averaged into a pass.
- Drift into a batch in flight (another owner's commits in this batch's files, or a target changed under the batch) follows the stale-head steps in [batch-review](batch-review.md): re-diff, classify findings, re-issue the verdict.

## Credential-safe evidence

Evidence is quoted in packets, issues, and logs that outlive the session. Keep it safe to paste anywhere:

- Show the command and a **redacted** result: exit code, counts, digests, and public fingerprints are evidence; values are usually not.
- Never paste: environment dumps, config file contents, raw authentication output, verbose connection logs (they carry usernames, home paths, and key locations), tokens or passwords in any form, or URLs with embedded credentials.
- Redact before attaching, not after: usernames and home paths become labels (`<target-user>`, `<repo-path>`), signed or expiring URLs become the endpoint name, and secret values become "present, not shown" when presence itself matters.
- Prove possession without disclosure: host-key fingerprints, public-key fingerprints, digests, and "exit 0 under identity X" lines carry the evidential weight a pasted secret never should.

## Multi-entry artifact verification

When the deliverable is an installable artifact (an app package, an installer, a bundle), verify the artifact itself, on the actual target, entry by entry.

1. Install from the built file, in the target environment, and record its digest. Results tied to a build log, a source tree, or an emulator do not verify the artifact that ships.
2. List every declared entry point in the installed artifact: each launcher icon or equivalent entry, its label, and what it is declared to open or run. The portable rule is "every declared entry"; how many a given project declares is that project's packet, not this skill.
3. Launch each entry on the target and record, per entry: the label tapped, what actually opened (foreground component or destination), and whether that matches the declared behaviour. Entries must be distinct in behaviour where the project declares them distinct; two entries that silently do the same thing are a finding.
4. For an entry declared to open an unaltered external surface (for example a stock web UI in the system browser), verify the negative too: it resolves to the external surface, not to an embedded or injected copy. Record the resolving component as evidence.
5. Verify from a fresh install state where the project requires one (clear data or reinstall), so defaults are proven, not inherited from the source environment. State the install's defaults in the packet evidence.
6. Tie every result line to the artifact digest from step 1. A rebuild invalidates entry results until they are re-run; a stale digest is the artifact form of a stale head.

Screenshots, when used, are evidence per entry and follow the credential-safe rules above: no signed-in content, tokens, or private paths visible, and the entry label in frame or in the caption.
