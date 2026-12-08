# Harness gotchas

Use these checks when a sign-in, model list, or skill load behaves unexpectedly.

## Codex sign-in

Device-code sign-in can be disabled for an account. Start the browser login with `codex login`. When it redirects to localhost on port 1455, ask the user to provide the complete callback URL through the harness secret prompt with `delivery: "file"`. Read that file without printing the URL, then call the callback locally with `curl`.

## Pi model patterns and skills

Pi interprets `:` in an `enabledModels` pattern as a thinking-level separator. Avoid `:free`; use `*free` to match free models. Pi reads user skills only from `~/.pi/agent/skills`.

## Antigravity skills

Antigravity does not load skills. Paste the relevant `SKILL.md` text into the prompt.

## Claude usage limits

The Claude OAuth usage endpoint can return 429 if called twice within about a minute. Prefer the cached `.claude.json` `cachedUsageUtilization` data, as `check-usage.mjs` does.
