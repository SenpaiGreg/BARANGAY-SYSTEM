# Backup and restore

The system backs up PostgreSQL records. This includes resident and household data, accounts, requests, documents, settings, and audit history. It stores profile picture values in a database text field; if a value points to a file outside the database, that external file is not automatically included. When Django `MEDIA_ROOT` is configured and exists, its files are also included. The current project has no configured `MEDIA_ROOT` or Django upload field.

## Download from the system

Sign in as Super Admin, open **Settings > System Backup**, and select **Download Backup**. Confirm your password. The ZIP contains:

- `barangay_records.backup`: PostgreSQL records in custom backup format; open with PostgreSQL tools, not a document viewer.
- `manifest.json`: creation time, size, SHA-256 checksum, and whether media was included.
- `README.md`: instructions included in the ZIP.
- `media/`: only when a configured Django media directory exists.

The backup is a point-in-time copy, not an automatic backup schedule. The audit trail records a denied or failed attempt or when the download starts. That download event is recorded after the database snapshot is made, so it is not inside that same backup. The audit trail cannot verify that the browser saved the ZIP. The ZIP is not encrypted: store it in a restricted, encrypted backup location, keep a separate copy, and do not upload it to GitHub or a public drive. There is no restore button in the application.

## Command-line backup

From `backend` in PowerShell, with PostgreSQL backup tools installed:

```powershell
.\venv\Scripts\python.exe tools\backup.py --destination '..\backups'
```

The script writes a timestamped folder with `barangay_records.backup` and `manifest.json`, plus `media/` if configured. It checks that `pg_restore` can list the archive; this is not a restore test. If `pg_dump` and `pg_restore` are not on PATH, set `PG_BIN` to their PostgreSQL `bin` directory. The local `backups/` directory is ignored by Git, but may sync through OneDrive if the repository is in a synced folder.

## Check and test a restore

Extract the downloaded ZIP to a private location. Compare the SHA-256 checksum with `database_sha256` in `manifest.json`:

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\private-backup\barangay_records.backup'
```

Replace that path with the extracted file's actual location. A checksum match verifies the file against the manifest stored in the same ZIP; it does not prove the backup is complete or independently authentic.

For a restore test, use a **separate PostgreSQL database and preferably a separate instance**, never the live database. Create an empty test database, then have an authorized operator run `pg_restore --exit-on-error --no-owner --no-acl` against the test database with the appropriate host, port, and database account. Check that expected tables and record counts are present and that the application can read the restored data. Restore `media/` separately when it exists. Restrict test access and delete the test copy when it is no longer needed.

For real recovery, stop application writes and make a fresh safety copy first. Restore to a new database, verify records and access, then change the application's private database configuration as part of a planned switch. The ZIP does not contain source code, `.env`, database credentials, or externally hosted files. Retain those separately for recovery.
