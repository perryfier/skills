---
name: t3-harness-setup
description: Set up isolated provider profiles in T3 Code and check their remaining usage and account separation. Use when adding, authenticating, or auditing provider profiles.
---

# T3 harness setup

Use this skill to configure and audit isolated provider profiles in T3 Code. Keep machine-specific profile IDs, labels, and paths in `~/.config/agent-harness/profiles.local.md`, outside the repository.

## Inspect profiles

1. Read `~/.config/agent-harness/profiles.local.md` for this machine's profile inventory. If it is missing, copy `references/profiles.local.example.md` there and replace its placeholders with local profile IDs and paths. Keep the file private and free of credentials.
2. Check current quota and usage with `node scripts/check-usage.mjs`. Add `--json` for one JSON object per profile. Add `--live` only when fresh Codex and OpenRouter credit data is needed; it reads their local credentials in memory and sends them to their usage endpoints. Kiro usage uses its ACP account usage call without starting a chat or model session.
3. Check account separation with `node scripts/check-accounts.mjs`. It prints only a ten-character SHA-256 prefix per known account. Resolve duplicate hashes before treating profiles as distinct. `unknown` means the local cache does not expose a stable account identifier.

## Add or authenticate a profile

1. Read `references/profile-setup.md` for the provider-specific isolation fields and login boundaries.
2. Add the provider instance through T3 Code's provider settings. Give each account a unique instance ID and a separate config or data directory.
3. Complete authentication in the provider's supported sign-in flow. Do not put credentials, device codes, or account emails in this skill or the local profile inventory.
4. Run both checks above. Confirm the new profile appears and its account hash differs from the other accounts for that provider.

## Keep the local inventory private

The shipped example contains placeholders only. Store machine-specific values in `~/.config/agent-harness/profiles.local.md` with mode `0600`. Never copy credentials or auth-file contents into it.
