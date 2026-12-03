# MediScan AI — Database Backup, Recovery & Disaster Management Guide

This guide describes operational procedures for backing up, verifying, and restoring the MediScan AI database and private document store in both development (SQLite) and production (PostgreSQL) environments.

---

## 1. Backup Strategy Overview

A complete MediScan AI backup requires two synchronized components:
1. **Relational Database:** Stores patient profiles, doctor verifications, audit events, prescription metadata, dose histories, and AI analysis results.
2. **Encrypted Object Store:** Stores the original uploaded prescription documents (JPEG/PNG/PDF).

| Environment | Database Target | Frequency | Retention |
|---|---|---|---|
| **Development** | SQLite (`mediscan.db`) | On commit / Manual | 7 days |
| **Production** | PostgreSQL (RDS / Aurora) | Continuous WAL + Daily Snapshot | 30 days |

---

## 2. Development (SQLite) Backup & Recovery

### Automated Backup Script (PowerShell)

Save and run this script to create a timestamped backup with WAL checkpointing:

```powershell
# scripts/backup-sqlite.ps1
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupDir = ".\backups\sqlite"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

# Force write-ahead log flush into main database file
sqlite3 .\mediscan.db "PRAGMA wal_checkpoint(TRUNCATE);"

# Copy database file
Copy-Item .\mediscan.db "$backupDir\mediscan_$timestamp.db"
Write-Host "SQLite backup created: $backupDir\mediscan_$timestamp.db"
```

### Development Recovery

To restore from a previous SQLite backup:

```powershell
# Stop backend server before restoring
Copy-Item ".\backups\sqlite\mediscan_YYYYMMDD_HHMMSS.db" .\mediscan.db
```

---

## 3. Production (PostgreSQL) Backup & Point-in-Time Recovery

### Physical / Logical Backup via `pg_dump`

To perform a logical backup with table schemas and data:

```bash
# Full compressed backup
pg_dump -h db-cluster.internal -U mediscan_admin -d mediscan_production \
  -F c -b -v -f /backups/postgres/mediscan_$(date +%Y%m%d_%H%M%S).dump

# Encrypt backup file with GPG or AWS KMS
gpg --encrypt --recipient ops@mediscan.ai /backups/postgres/mediscan_*.dump
```

### Restoring PostgreSQL Database

```bash
# 1. Create a clean database target
createdb -h db-cluster.internal -U mediscan_admin mediscan_restored

# 2. Restore using pg_restore
pg_restore -h db-cluster.internal -U mediscan_admin -d mediscan_restored \
  -v /backups/postgres/mediscan_20261014_180000.dump

# 3. Verify Alembic migration version
alembic current
```

---

## 4. Alembic Migration Rollback & Troubleshooting

If a database schema change needs to be rolled back safely:

```powershell
# Check current migration revision
alembic current

# Rollback one migration step
alembic downgrade -1

# Rollback to specific known good revision
# alembic downgrade 37fb5288e3b8
```

---

## 5. Private Storage (Prescription Images) Backup

When using local storage (`STORAGE_BACKEND=local`):
```powershell
# Backup uploads directory
Compress-Archive -Path .\backend\uploads\* -DestinationPath ".\backups\uploads_$(Get-Date -Format 'yyyyMMdd_HHmmss').zip"
```

When using AWS S3 (`STORAGE_BACKEND=s3`):
Enable S3 Versioning and Cross-Region Replication (CRR) on the bucket:
```bash
aws s3api put-bucket-versioning \
  --bucket mediscan-prod-prescriptions-private \
  --versioning-configuration Status=Enabled
```

---

## 6. Verification and Disaster Drill Protocol

To ensure disaster readiness:
1. Conduct a scheduled restoration drill every quarter in a staging environment.
2. Verify that decrypted user passwords match Argon2id hashes and can authenticate.
3. Validate that audit events (`audit_events` table) preserve sequential timeline integrity.
4. Verify that private prescription images resolve and match prescription IDs.
