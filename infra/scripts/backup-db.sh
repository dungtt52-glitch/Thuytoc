#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

PGPASSWORD="${POSTGRES_PASSWORD:-thuytoc_dev_pass}" pg_dump \
  -h "${POSTGRES_HOST:-localhost}" \
  -p "${POSTGRES_PORT:-5432}" \
  -U "${POSTGRES_USER:-thuytoc}" \
  -d "${POSTGRES_DB:-thuytoc_db}" \
  --format=plain --no-owner --no-acl \
  | gzip > "${BACKUP_DIR}/thuytoc_${TIMESTAMP}.sql.gz"

find "$BACKUP_DIR" -name "thuytoc_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "Backup completed: ${BACKUP_DIR}/thuytoc_${TIMESTAMP}.sql.gz"
