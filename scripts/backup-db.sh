#!/bin/bash
# Enterprise Database Backup Script
# Version: 1.0
set -e

# Configuration variables
BACKUP_DIR="/tmp/backups"
TIMESTAMP=$(date +"%Y%m%d%H%M%S")
DB_NAME="fleet_db"
DB_USER="fleet_user"
DB_HOST="localhost"
DB_PORT="5432"
PGPASSWORD="fleet_password"
S3_BUCKET="s3://fleet-backups-prod"
GPG_RECIPIENT="backup@fleetgps.com"

echo "[$(date)] Démarrage de la sauvegarde PostgreSQL..."
mkdir -p "$BACKUP_DIR"

# 1. Exporter la structure et les données de la base
EXPORT_FILE="$BACKUP_DIR/db_backup_$TIMESTAMP.sql"
PGPASSWORD="$PGPASSWORD" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -F p -f "$EXPORT_FILE"

# 2. Archiver et compresser le fichier SQL
tar -czf "$EXPORT_FILE.tar.gz" -C "$BACKUP_DIR" "db_backup_$TIMESTAMP.sql"

# 3. Chiffrer l'archive avec GPG
ENCRYPTED_FILE="$EXPORT_FILE.tar.gz.gpg"
gpg --encrypt --recipient "$GPG_RECIPIENT" --trust-model always --output "$ENCRYPTED_FILE" "$EXPORT_FILE.tar.gz"

# 4. Transférer le fichier chiffré vers le stockage objet S3 externe
aws s3 cp "$ENCRYPTED_FILE" "$S3_BUCKET/db_backup_$TIMESTAMP.tar.gz.gpg"

# 5. Nettoyer les fichiers locaux temporaires
rm -f "$EXPORT_FILE" "$EXPORT_FILE.tar.gz" "$ENCRYPTED_FILE"

echo "[$(date)] Sauvegarde PostgreSQL terminée et téléversée sur S3 avec succès."
