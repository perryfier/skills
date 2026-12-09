# Antigravity OAuth

Use a unique instance ID for each account. T3 keeps each Antigravity instance in isolated provider state derived from that ID.

## Register the instance

In T3 Code provider settings, add an instance like this and keep any existing provider configuration:

```json
{
  "<instanceId>": {
    "driver": "antigravity",
    "displayName": "Antigravity (<instanceId>)",
    "enabled": true,
    "config": { "authMethod": "oauth-personal" }
  }
}
```

## Start and complete sign-in

Use the T3 home from this environment. Its default is `~/.t3`, and `T3CODE_HOME` overrides it:

Issue a short-lived session token with only the scopes required for provider sign-in. Keep the file private and never print its contents:

```bash
set -eu
T3_HOME="${T3CODE_HOME:-$HOME/.t3}"
T3="$(ls -d "$T3_HOME"/runtime/versions/*/t3 | sort -V | tail -1)"
umask 077
TOKEN_FILE="$(mktemp)"
FLOW_FILE="$(mktemp)"
SECRET_FILE=""
cleanup() {
  rm -f "$TOKEN_FILE" "$FLOW_FILE"
  if [ -n "$SECRET_FILE" ]; then rm -f "$SECRET_FILE"; fi
}
trap cleanup EXIT
"$T3" auth session issue --scope providers:manage --scope orchestration:read --label "<instanceId> sign-in" --ttl 1h --token-only > "$TOKEN_FILE"
node scripts/ag-auth.mjs start "$TOKEN_FILE" "<instanceId>" "$FLOW_FILE"
```

Read `authorizationUrl` from the flow file in memory and pass it to `request_secret` with `delivery: "file"` and a label such as `Antigravity OAuth code (<instanceId>)`. Do not print the URL or edit it. Google rejects a modified authorization URL. The T3 flow expires after about five minutes and becomes invalid if the T3 server restarts.

Pass the in-memory URL directly to the secret request:

```js
await request_secret({
  delivery: "file",
  url: flow.authorizationUrl,
  label: "Antigravity OAuth code (<instanceId>)",
});
```

Pass the secret file returned by `request_secret` to the response command. The helper reads the code in memory and removes that secret file after reading it:

```bash
SECRET_FILE="<path returned by request_secret>"
node scripts/ag-auth.mjs respond "$TOKEN_FILE" "<instanceId>" "$FLOW_FILE" "$SECRET_FILE"
```

If sign-in does not complete, start a fresh flow and request a new code. Never reuse an expired flow.

If the helper reports `protocol drift`, T3 Code's private sign-in contract has changed. The message names the fact to re-verify (a `t3.ws.*` or `t3.auth.*` entry in `scripts/t3-facts.json`); those are agent-only facts, so `node scripts/t3-facts.mjs` skips them and only checks `t3.auth.cli.subcommands` live. Re-verify the named fact against the installed build, and update the helper and `scripts/t3-facts.json` together. Do not retry the same command, and do not patch the helper by guessing at the new shape.
