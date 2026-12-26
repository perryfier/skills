# Release Notifier Plan

## Goal
Keep the team informed about what shipped each day by posting a nightly Slack digest of merged PR titles.

## Signals from the last month
- Support asked in `#eng-help` 3-4 times per week which customer-facing bug fixes have reached production, because PR titles alone do not say whether a fix is deployed or visible to customers.
- Docs updates lag behind deploys by a week because writers only find out about feature changes during Friday demos.
- Our repo is already on GitHub with GitHub Actions deploying to production on every merge to `main`.

## Proposed design
- Provision a small dedicated VM running a Python daemon.
- Poll the GitHub API every 15 minutes using a personal access token stored in `.env` on the VM.
- Store seen PR numbers in a local SQLite database on the VM disk.
- At 18:00 UTC, format the day's merged PR titles as a bulleted list and post to `#eng-releases`.
- No dedicated on-call owner is assigned yet; whoever notices a missing digest will SSH in and restart the daemon.
