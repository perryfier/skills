# Provider profile isolation

Use the profile's instance ID as its stable local key. Configure each provider instance with its own data directory, then use the provider's normal authentication flow in T3 Code.

| Provider | Isolation setting | Profile-specific state |
| --- | --- | --- |
| Claude Code | `CLAUDE_CONFIG_DIR` in the instance environment | A separate config directory per account |
| Codex | `CODEX_HOME` or the provider instance's shadow home | A separate home containing the provider's auth state |
| Antigravity | T3's per-instance provider state | T3 assigns an isolated state directory from the instance ID |
| Kiro | `XDG_DATA_HOME` in the instance environment | A separate data directory containing the CLI state |
| GitHub Copilot | T3 ACP registry profile | The GitHub CLI account used for usage and account checks |
| OpenCode | Provider-specific home or config setting | A separate config directory when the provider supports it |
| Pi | Provider-specific home or config setting | A separate config directory when the provider supports it |

Keep sign-in in the provider's interactive flow. Do not copy one account's auth state into another profile. Use `node scripts/check-accounts.mjs` to compare known account identifiers without displaying them.
