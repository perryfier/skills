---
name: t3-harness-setup
description: Set up isolated provider profiles in T3 Code and check their remaining usage and account separation. Use when adding, authenticating, or auditing provider profiles.
---

# T3 harness setup

Use this skill to configure and audit provider profiles in T3 Code. Use the configured profile inventory if available. Otherwise discover profile IDs and paths from T3 settings.

Treat this as a host-specific runbook. Keep machine-specific paths, profile IDs, versions, and account details in the local profile file, and rediscover installed versions and paths during each run.

## Inspect

1. Check remaining usage with `node scripts/check-usage.mjs`. Add `--json` for one JSON object per profile. Add `--live` for fresh Codex usage. Pi rows always read OpenRouter credits and the `free_daily` window live. A window whose reset time has passed shows `refresh needed` and carries `stale: true` with no usage numbers, because its cached reading predates the reset.
2. Compare account separation with `node scripts/check-accounts.mjs`. It prints a ten-character SHA-256 prefix for each known account. `unknown` means no stable identifier is available.
3. Check local harness health with `node scripts/check-health.mjs`. Add `--json` for machine-readable results. Its `T3 facts` check runs the live probes in `scripts/t3-facts.json` (which can also be run standalone with `node scripts/t3-facts.mjs [--json]`) and fails naming any drifted fact; unprobeable MCP and adapter facts stay marked `probe: "agent"`. The T3 home is `$T3CODE_HOME` when set, with `~` expanded, otherwise `~/.t3`. The scripts share this resolution and read provider settings, caches, and profile folders from that home.

Load [references/GOTCHAS.md](references/GOTCHAS.md) only when a sign-in, model list, or skill load misbehaves.

## Add or authenticate

Choose the provider reference for the account being set up:

- [Antigravity OAuth](references/antigravity.md)
- [Kiro device login](references/kiro.md)
- [Claude profile login](references/claude.md)
- [Other provider isolation settings](references/profile-setup.md)

Use a unique `<instanceId>` and a separate provider data directory for each account. Keep credentials in the provider's sign-in flow and out of the local profile inventory.

Never print secrets, sign-in codes or tokens in command output or chat: check only exit codes and non-secret status fields. Give secret or sign-in cards at least 15 minutes, and run a device-code login in a real PTY that stays alive until the approval is redeemed.

## Verify

1. Run `node scripts/check-usage.mjs` and confirm the profile has a quota row or an explicit `unavailable` result.
2. Run `node scripts/check-accounts.mjs` and confirm its hash differs from other known accounts for that provider. Unknown identifiers stay unknown; do not substitute email checks.
