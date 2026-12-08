---
name: t3-harness-setup
description: Set up isolated provider profiles in T3 Code and check their remaining usage and account separation. Use when adding, authenticating, or auditing provider profiles.
---

# T3 harness setup

Use this skill to configure and audit provider profiles in T3 Code. Read `~/.config/agent-harness/profiles.local.md` for this machine's profile IDs, labels, and storage paths.

## Inspect

1. Check remaining usage with `node scripts/check-usage.mjs`. Add `--json` for one JSON object per profile. Add `--live` only for fresh Codex usage and OpenRouter credit data.
2. Compare account separation with `node scripts/check-accounts.mjs`. It prints a ten-character SHA-256 prefix for each known account. `unknown` means no stable identifier is available.

## Add or authenticate

Choose the provider reference for the account being set up:

- [Antigravity OAuth](references/antigravity.md)
- [Kiro device login](references/kiro.md)
- [Claude profile login](references/claude.md)
- [Other provider isolation settings](references/profile-setup.md)

Use a unique `<instanceId>` and a separate provider data directory for each account. Keep credentials in the provider's sign-in flow and out of the local profile inventory.

## Verify

1. Run `node scripts/check-usage.mjs` and confirm the profile has a quota row or an explicit `unavailable` result.
2. Run `node scripts/check-accounts.mjs` and confirm its hash differs from other known accounts for that provider. Unknown identifiers stay unknown; do not substitute email checks.
