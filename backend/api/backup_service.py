"""Produce a downloadable PostgreSQL and media snapshot in temporary storage."""

import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings

BACKUP_GUIDE = """# Barangay System Backup

This ZIP is a point-in-time copy of the Barangay System's records. Keep it private.
It contains residents' personal information and account records. The ZIP itself is not encrypted.

## What's inside

- `barangay_records.backup` - the complete PostgreSQL records in PostgreSQL's custom backup format. It is not a document you open by double-clicking. It includes residents, households, accounts, requests, documents, settings, audit trails, and profile pictures stored in the database.
- `manifest.json` - the creation time in UTC, backup file size, and SHA-256 checksum. This helps an administrator check that the records file has not changed or become damaged. It does not contain the resident list.
- `media/` - uploaded files, only when separate media storage is configured. It may be absent.

## How to use it

For a recovery, give this ZIP to the authorized system administrator. They should compare the SHA-256 checksum of `barangay_records.backup` with `database_sha256` in `manifest.json`, restore it to a separate PostgreSQL database using `pg_restore`, check the records, and only then plan the switch from the live database. Do not restore directly over live records. Restore `media/` as well if it exists.

This backup does not contain the React/Django source code, `.env`, or database passwords. Keep those separately. The Download Backup button records that a download started, but it cannot confirm where the browser saved the ZIP. Store it in an approved encrypted location and never upload it to a public repository.
"""


def postgres_binary(name):
    directory = os.environ.get('PG_BIN')
    candidates = ([Path(directory) / (name + '.exe')] if directory else []) + [
        Path(f'C:/Program Files/PostgreSQL/{version}/bin/{name}.exe') for version in range(20, 10, -1)
    ]
    found = shutil.which(name) or next((str(candidate) for candidate in candidates if candidate.is_file()), None)
    if not found:
        raise RuntimeError('PostgreSQL backup tools are unavailable.')
    return found


def create_downloadable_backup():
    """Return a seeked file and metadata; caller hands the file to FileResponse."""
    db = settings.DATABASES['default']
    if db['ENGINE'] != 'django.db.backends.postgresql':
        raise RuntimeError('PostgreSQL backup is not configured.')
    stream = tempfile.SpooledTemporaryFile(max_size=8 * 1024 * 1024, mode='w+b')
    try:
        with tempfile.TemporaryDirectory(prefix='barangay-backup-') as directory:
            dump = Path(directory) / 'barangay_records.backup'
            environment = os.environ.copy()
            environment['PGPASSWORD'] = db.get('PASSWORD') or ''
            command = [postgres_binary('pg_dump'), '--format=custom', '--no-owner', '--no-acl',
                       '--file', str(dump), '--host', str(db.get('HOST') or 'localhost'),
                       '--port', str(db.get('PORT') or '5432'), '--username', str(db['USER']), str(db['NAME'])]
            result = subprocess.run(command, env=environment, capture_output=True, timeout=600)
            if result.returncode:
                raise RuntimeError('Could not create the database backup.')
            subprocess.run([postgres_binary('pg_restore'), '--list', str(dump)], check=True,
                           capture_output=True, timeout=60)
            checksum = hashlib.sha256()
            with dump.open('rb') as source:
                for chunk in iter(lambda: source.read(1024 * 1024), b''):
                    checksum.update(chunk)
            media_root = getattr(settings, 'MEDIA_ROOT', None)
            media = Path(media_root) if media_root else None
            manifest = {
                'created_at_utc': datetime.now(timezone.utc).isoformat(),
                'database_sha256': checksum.hexdigest(),
                'database_bytes': dump.stat().st_size,
                'media_included': bool(media and media.is_dir()),
            }
            with zipfile.ZipFile(stream, 'w', compression=zipfile.ZIP_DEFLATED) as package:
                package.write(dump, 'barangay_records.backup')
                if media and media.is_dir():
                    for file in media.rglob('*'):
                        if file.is_file() and not file.is_symlink():
                            package.write(file, 'media/' + file.relative_to(media).as_posix())
                package.writestr('manifest.json', json.dumps(manifest, indent=2))
                package.writestr('README.md', BACKUP_GUIDE)
        stream.seek(0)
        return stream, manifest
    except Exception:
        stream.close()
        raise
