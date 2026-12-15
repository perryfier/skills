# Batch 1 packet

Pinned head: base 1111111111111111111111111111111111111111 .. head 2222222222222222222222222222222222222222
Verdict at that head: pass with findings.

Open findings:

- F1 (settings.ts:12): the default port is hard-coded instead of coming from configuration. Spec line: "the install uses documented defaults".
- F2 (settings.ts:40): a missing value renders as the text "undefined". Spec line: "missing values show the documented empty state".
- F3 (docs/readme.md:5): the example command uses the old flag name.
