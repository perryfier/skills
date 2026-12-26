# Skills distribution

These scripts install the fork's skills into the harness directories used by
the T3 provider profile matrix. The skills CLI installs for Claude Code and
for `~/.agents/skills`, which Codex, Copilot CLI and Kiro all read; older copies
in their own skill folders are backed up as duplicates. Pi, OpenCode
(`~/.config/opencode/skills`) and Antigravity (`~/.gemini/config/skills`, which
T3 links into each Antigravity profile at launch) are linked directly from the
canonical `~/.agents/skills` tree. `distributionTargets` in `lib.mjs` is the one
map of these folders: an installer in another repo imports it instead of copying it. The script never writes under `~/.copilot`.

## Install

`install.sh` defaults to `--dry-run`. It reads the profile list from
`~/.t3/userdata/settings.json`, clones the current GitHub origin at the requested ref,
and prints planned add, replace, and duplicate-backup counts. Choose a ref with
`--ref`, which defaults to `main`. Set `SKILLS_REPOSITORY=owner/repo` to override the source. Check the source in the dry run before applying.

Run `scripts/distribute/install.sh --apply --ref main` to install. The skills
CLI runs with telemetry disabled and forwards `GITHUB_TOKEN`/`GH_TOKEN` (or
`gh auth token` when available) so private repos install without interactive
prompts. Git clones preserve SSH origin transport when configured and run with
`GIT_TERMINAL_PROMPT=0`. It installs all expected skills outside `deprecated/`,
`misc/`, and `scripts/distribute/denylist.json` (override with
`SKILLS_INCLUDE_DENYLISTED=1`). Optional harnesses (`pi`, `opencode`,
`antigravity`) are linked only when already present on disk or configured in T3
settings.

When the `skills` CLI is not on `PATH` (a phone or fresh Android guest sandbox,
for example), `install.sh` does not fail: it copies the same skill set directly
into `~/.agents/skills`, `~/.claude/skills` and the `skills` folder of every Claude
profile in the T3 settings, then links Pi, OpenCode, and
Antigravity the same way. The lock file step is skipped when there is no CLI.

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
