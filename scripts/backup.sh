#!/usr/bin/env bash
set -euo pipefail

# Nightly backup: dumps Postgres and archives the blob volume, both via
# `docker compose exec` against the already-running containers — this
# avoids needing to know the compose project's volume-naming prefix, since
# both containers already have the right mounts.
#
# Run this ON THE VPS via cron, e.g.:
#   0 3 * * * /path/to/e-reader/scripts/backup.sh >> /var/log/ereader-backup.log 2>&1
#
# This only writes backups to a local directory on the same disk as
# everything it's backing up — that is NOT the guarantee against data loss;
# it's the raw material for one. Copy $BACKUP_DIR somewhere off this VPS
# (rsync to another host, a cheap object-storage bucket, whatever) — a
# backup that dies with the VPS it's backing up isn't a backup.

cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

echo "[$TIMESTAMP] Dumping Postgres..."
docker compose exec -T postgres pg_dump -U ereader ereader | gzip > "$BACKUP_DIR/postgres-$TIMESTAMP.sql.gz"

echo "[$TIMESTAMP] Archiving blob storage..."
docker compose exec -T api tar czf - -C /data/blobs . > "$BACKUP_DIR/blobs-$TIMESTAMP.tar.gz"

echo "[$TIMESTAMP] Pruning local backups older than $KEEP_DAYS days..."
find "$BACKUP_DIR" -type f -mtime "+$KEEP_DAYS" -delete

echo "[$TIMESTAMP] Done: $BACKUP_DIR/postgres-$TIMESTAMP.sql.gz, $BACKUP_DIR/blobs-$TIMESTAMP.tar.gz"
