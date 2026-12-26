# Plan: add nullable `archived_at` column to `notes` table

Context: Single-node internal SQLite tool (~3,200 rows; SQLite settled in ADR-004).

Steps:
1. Back up `notes.db` to `notes.db.bak.<timestamp>` and verify integrity with `PRAGMA integrity_check`.
2. Run `ALTER TABLE notes ADD COLUMN archived_at TEXT NULL;` (tested on a production copy in 12 ms).
3. Run existing test suite plus a new test asserting old queries ignore `archived_at` and new queries filter `archived_at IS NULL`.
4. Rollback: stop process and restore `notes.db.bak.<timestamp>` if smoke check fails.
