# Local provider profiles

Keep this file at `~/.config/agent-harness/profiles.local.md`, outside version control, with mode `0600`. Store profile IDs and non-secret storage paths only. Never add emails, credentials, device codes, or auth-file contents.

```json
[
  {
    "id": "<provider-instance-id>",
    "driver": "<provider-driver>",
    "displayName": "<local-label>",
    "enabled": true,
    "environment": [
      { "name": "<ISOLATION_VARIABLE>", "value": "<profile-specific-directory>" }
    ],
    "config": {
      "binaryPath": "<provider-command-or-path>",
      "shadowHomePath": "<isolated-provider-home>"
    }
  }
]
```
