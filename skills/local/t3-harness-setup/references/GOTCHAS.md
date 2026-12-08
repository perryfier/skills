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

## Claude usage limits

The Claude OAuth usage endpoint can return 429 if called twice within about a minute. Prefer the cached `.claude.json` `cachedUsageUtilization` data, as `check-usage.mjs` does.
