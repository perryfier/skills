---
name: t3-harness-setup
description: Set up isolated provider profiles in T3 Code and check their remaining usage and account separation. Use when adding, authenticating, or auditing provider profiles.
---

# T3 harness setup

Host-specific runbook for isolated T3 Code provider profiles. Keep machine-specific paths, profile IDs, versions, and account details in the local profile inventory; rediscover installed paths and versions each run. T3 home resolves to `$T3CODE_HOME` (with `~` expanded) or `~/.t3`.

## Inspect (deterministic verifiers)

1. **Usage:** `node scripts/check-usage.mjs [--json] [--live]`. `--live` fetches fresh Codex usage; Pi rows always read OpenRouter credits and `free_daily` live. Reset-past windows report `refresh needed` and `stale: true` with no numbers.
2. **Account separation:** `node scripts/check-accounts.mjs` prints a 10-char SHA-256 prefix per known account (`unknown` when no stable ID exists).
3. **Harness health:** `node scripts/check-health.mjs [--json]` runs live probes from `scripts/t3-facts.json` (also standalone via `node scripts/t3-facts.mjs [--json]`) and fails naming any drifted fact; unprobeable MCP/adapter facts stay `probe: "agent"`.

Load [references/GOTCHAS.md](references/GOTCHAS.md) only when sign-in, model listing, or skill loading misbehaves.

## Add or authenticate

Pick the provider guide: [Antigravity OAuth](references/antigravity.md), [Kiro device login](references/kiro.md), [Claude profile login](references/claude.md), or [Other provider isolation settings](references/profile-setup.md).

- Give every account a unique `<instanceId>` and separate provider data directory; keep credentials in the provider's sign-in flow and out of the local profile inventory.
- Never print secrets, sign-in codes, or tokens in output or chat (check exit codes and non-secret status fields only). Give secret/sign-in cards at least 15 minutes, and run device-code logins in a real PTY that stays alive until redeemed.

## Verify

1. `node scripts/check-usage.mjs`: confirm a quota row or explicit `unavailable`.
2. `node scripts/check-accounts.mjs`: confirm the hash differs from other known accounts for that provider (leave `unknown` as `unknown`; do not substitute email checks).
