"""Back up PostgreSQL and configured Django media without changing live records."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django  # noqa: E402
django.setup()
from django.conf import settings  # noqa: E402


def binary(name):
    candidates = [Path(os.environ.get("PG_BIN", "")) / (name + ".exe")] if os.environ.get("PG_BIN") else []
    candidates += [Path(f"C:/Program Files/PostgreSQL/{version}/bin/{name}.exe") for version in range(20, 10, -1)]
    found = shutil.which(name) or next((str(candidate) for candidate in candidates if candidate.is_file()), None)
    if not found:
        raise RuntimeError(f"{name} not found. Set PG_BIN to the PostgreSQL bin directory.")
    return found


def digest(path):
    hasher = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def run_backup(destination):
    db = settings.DATABASES["default"]
    if db["ENGINE"] != "django.db.backends.postgresql":
        raise RuntimeError("This backup requires the configured PostgreSQL database.")
    destination = destination.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    folder = destination / datetime.now(timezone.utc).strftime("barangay_%Y%m%dT%H%M%SZ")
    folder.mkdir(exist_ok=False)
    archive = folder / "barangay_records.backup"
    env = os.environ.copy()
    env["PGPASSWORD"] = db.get("PASSWORD") or ""
    command = [binary("pg_dump"), "--format=custom", "--no-owner", "--no-acl", "--file", str(archive),
               "--host", str(db.get("HOST") or "localhost"), "--port", str(db.get("PORT") or "5432"),
               "--username", str(db["USER"]), str(db["NAME"])]
    result = subprocess.run(command, env=env, capture_output=True, text=True, timeout=600)
    if result.returncode:
        archive.unlink(missing_ok=True)
        raise RuntimeError("PostgreSQL backup failed: " + result.stderr.strip()[:500])
    media = getattr(settings, "MEDIA_ROOT", None)
    copied_media = False
    if media and Path(media).is_dir():
        shutil.copytree(media, folder / "media")
        copied_media = True
    manifest = {"created_at_utc": datetime.now(timezone.utc).isoformat(), "database": db["NAME"],
                "database_backup": "barangay_records.backup", "database_sha256": digest(archive),
                "database_bytes": archive.stat().st_size, "media_copied": copied_media}
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    subprocess.run([binary("pg_restore"), "--list", str(archive)], check=True, capture_output=True, timeout=60)
    print(f"Backup created: {folder}")
    print(f"Barangay records backup: {manifest['database_bytes']} bytes; SHA-256: {manifest['database_sha256']}")
    print("Media directory: " + ("copied" if copied_media else "not configured or not present"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--destination", required=True, type=Path, help="Private local backup directory; do not publish it")
    arguments = parser.parse_args()
    try:
        run_backup(arguments.destination)
    except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
