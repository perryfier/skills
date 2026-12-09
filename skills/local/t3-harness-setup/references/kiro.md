# Kiro device login

Give every Kiro account its own instance ID and `XDG_DATA_HOME`. The default `kiro` instance uses the regular local data directory. Other IDs use a directory under the configured T3 home.

## Register the instance

In T3 Code provider settings, add an instance with its own data directory. Set `binaryPath` to the installed `kiro-cli` path when it is not on `PATH`.

```json
{
  "<instanceId>": {
    "driver": "kiro",
    "displayName": "Kiro (<instanceId>)",
    "enabled": true,
    "environment": [
      {
        "name": "XDG_DATA_HOME",
        "value": "<T3_HOME>/userdata/providers/kiro/<instanceId>/xdg-data",
        "sensitive": false
      }
    ],
    "config": { "binaryPath": "<kiro-cli-path>", "customModels": [] }
  }
}
```

## Sign in

Set `T3CODE_HOME` if T3 uses a non-default home. Set `KIRO_CLI_PATH` or pass the binary path when `kiro-cli` is not on `PATH`. Use `KIRO_XDG_DATA_HOME` only when the T3 instance is configured with that same custom data directory:

```bash
T3CODE_HOME="<T3_HOME>" KIRO_CLI_PATH="<kiro-cli-path>" python3 scripts/kiro-device-login.py "<instanceId>"
```

The helper sets the profile's `XDG_DATA_HOME` and runs the provider's interactive Builder ID device flow in the current terminal. Complete the sign-in directly with Kiro. Keep the device code in the provider flow and out of chat or logs.

The helper defaults `T3CODE_HOME` to `~/.t3` and `KIRO_CLI_PATH` to `kiro-cli`. If the instance is the default `kiro` ID, its default data directory is `~/.local/share`. Non-default instances resolve their profile folder through `scripts/t3-home.mjs`, so `node` must be on `PATH` and only a leading `~` or `~/` in `T3CODE_HOME` is expanded.
