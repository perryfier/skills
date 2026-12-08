# Harness gotchas

Use these checks when a sign-in, model list, or skill load behaves unexpectedly.

## Codex sign-in

Device-code sign-in can be disabled for an account. Start the browser login with `codex login`. When it redirects to localhost on port 1455, ask the user to provide the complete callback URL through the harness secret prompt with `delivery: "file"`. Read that file without printing the URL, then call the callback locally with `curl`.

## Pi model patterns and skills

Pi interprets `:` in an `enabledModels` pattern as a thinking-level separator. Avoid `:free`; use `*free` to match free models. Pi reads user skills only from `~/.pi/agent/skills`.

`pi -p` can wait indefinitely for stdin to close. Run non-interactive calls with `</dev/null`. To route a model through OmniRoute, use `pi --provider omniroute --model cfp/<org>/<model>`. The Pi-OmniRoute shim currently doubles streamed tokens for some models, including `mistral-small-3.1`, `qwen2.5-coder-32b`, and `llama-4-scout`. Keep those models out of `~/.pi/agent/models.json` until the shim is fixed.

When routing Pi requests through OpenRouter, check the `free_daily` window reported by `node scripts/check-usage.mjs` (Pi rows are always live) before choosing free models. The `/api/v1/key` quota is 50 requests per day until at least $10 in credits have been purchased, then 1,000 per day. Both tiers allow 20 requests per minute.

When testing the skills CLI in a sandbox, setting a fake `HOME` is not sufficient. The CLI honors an inherited `CLAUDE_CONFIG_DIR`, which can direct writes into the caller's Claude profile. Unset `CLAUDE_CONFIG_DIR` or point it at a decoy directory before any test install.

## Antigravity skills

Antigravity does not load skills. Paste the relevant `SKILL.md` text into the prompt.

## Global instruction paths

The harness scripts resolve the T3 home in one place. `$T3CODE_HOME` overrides `~/.t3`, and a leading `~` expands to the current home. Provider settings, usage caches, and Antigravity profile folders derive from that resolved home.

`check-health.mjs` looks for the safeguards file where each provider reads its global instructions:

| Driver | Global instructions |
| --- | --- |
| Claude | `CLAUDE.md` in the instance's `homePath`, `CLAUDE_CONFIG_DIR`, or `~/.claude`. A `@<path>` line imports the file. |
| Codex | `AGENTS.override.md`, else `AGENTS.md`, in the shadow home, `homePath`, `CODEX_HOME`, or `~/.codex` |
| Kiro | Every `.md` in `~/.kiro/steering` |
| Pi | The first of `AGENTS.override.md`, `AGENTS.md`, `CLAUDE.md` in `PI_CODING_AGENT_DIR` or `~/.pi/agent` |
| OpenCode | `AGENTS.md` in `OPENCODE_CONFIG_DIR` or `$XDG_CONFIG_HOME/opencode`, else `~/.claude/CLAUDE.md` as plain text |
| Antigravity | `AGENTS.md`, `GEMINI.md`, and their `config/` copies in the profile's `GEMINI_HOME` |

T3 runs each Antigravity profile with `GEMINI_HOME` set to `~/.t3/userdata/providers/antigravity/<sha256 of the instance ID>`, so agy never reads `~/.gemini` directly. At each launch, T3 links that folder's `AGENTS.md` and `GEMINI.md` to the same files in `~/.gemini`, and it removes the link when the `~/.gemini` file is missing. Link the safeguards file at `~/.gemini/GEMINI.md`, not inside a profile.

OpenCode does not expand `@` imports, so a `~/.claude/CLAUDE.md` that only imports the safeguards file gives OpenCode the import line and nothing else. Link `~/.config/opencode/AGENTS.md` instead.

## Claude usage limits

The Claude OAuth usage endpoint can return 429 if called twice within about a minute. Prefer the cached `.claude.json` `cachedUsageUtilization` data, as `check-usage.mjs` does.
