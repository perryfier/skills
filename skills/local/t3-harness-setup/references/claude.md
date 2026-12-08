# Claude profile login

Give each Claude account its own `CLAUDE_CONFIG_DIR`. Keep the default profile's existing `config` and `customModels` values when adding the environment setting.

## Register and sign in

Use a unique instance ID and a separate config directory under the configured T3 home:

```json
{
  "<instanceId>": {
    "driver": "claudeAgent",
    "binaryPath": "claude",
    "environment": [
      {
        "name": "CLAUDE_CONFIG_DIR",
        "value": "<T3_HOME>/userdata/providers/claude/<instanceId>/config",
        "sensitive": false
      }
    ]
  }
}
```

```bash
T3_HOME="${T3CODE_HOME:-$HOME/.t3}"
CLAUDE_CONFIG_DIR="$T3_HOME/userdata/providers/claude/<instanceId>/config"
install -d -m 700 "$CLAUDE_CONFIG_DIR"
CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" claude auth login --claudeai
```

Complete the provider's local sign-in flow. Do not omit `CLAUDE_CONFIG_DIR`, because that would use the shared Claude config.

## Check sign-in without showing account details

Pipe the JSON status into Node and print only the login state:

```bash
set -o pipefail
CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" claude auth status --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>console.log(JSON.parse(s).loggedIn === true ? "logged in" : "not logged in"))'
```

Run `node scripts/check-accounts.mjs` to compare known account hashes. Do not compare or print account emails.
