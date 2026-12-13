# Skills distribution

These scripts install the fork's skills into the harness directories used by
the T3 provider profile matrix. The skills CLI installs for Claude Code and
for `~/.agents/skills`, which Codex, OpenCode, Copilot CLI and Kiro all read;
older copies in their own skill folders are backed up as duplicates. The
script never writes under `~/.copilot`.

## Install

`install.sh` defaults to `--dry-run`. It reads the profile list from
`~/.t3/userdata/settings.json`, clones the current GitHub origin at the requested ref,
and prints planned add, replace, and duplicate-backup counts. Choose a ref with
`--ref`, which defaults to `main`. Set `SKILLS_REPOSITORY=owner/repo` to override the source. Check the source in the dry run before applying.

Run `scripts/distribute/install.sh --apply --ref main` to install. The skills
CLI runs with telemetry disabled. It installs all expected skills outside
`deprecated/` and `misc/`, including `in-progress/` and `local/`. The script
adds the Pi links and the Antigravity profile links that the CLI misses.
Antigravity may not load skills in current versions, so those links support
future versions.

Every apply run backs up the global skills CLI lock file, duplicate entries,
and old skill folders that are no longer in the fork before moving or
replacing them. Backups are stored under
`~/.agents/backups/skills-<timestamp>/`.

## Verify

Run `scripts/distribute/verify.sh [ref]` after installation. It compares each
provider profile's resolved skill names and content hashes against the fork at
that ref. The command exits non-zero if any profile has missing, extra, or
stale skills.

## Release and rollback

`release.sh` and `rollback.sh` also default to dry-run. Run
`scripts/distribute/release.sh --apply` to tag the current commit as
`live/<date>` (with a numeric suffix for another release that day), push the
tag, install it, and verify it. Run `scripts/distribute/rollback.sh --apply`
to reinstall and verify the previous `live/*` tag.
