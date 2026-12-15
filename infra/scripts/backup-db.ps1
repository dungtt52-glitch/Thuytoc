# Automated PostgreSQL Backup Script for Windows Servers (THỦY TỘC)
param(
  [string]$BackupDir = ".\backups",
  [int]$RetentionDays = 30,
  [string]$PgHost = "localhost",
  [int]$PgPort = 5432,
  [string]$PgUser = "thuytoc",
  [string]$PgDb = "thuytoc_db"
)

if (-not (Test-Path $BackupDir)) {
  New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $BackupDir "thuytoc_${timestamp}.sql"

Write-Host "Starting PostgreSQL backup to $outFile ..."
pg_dump -h $PgHost -p $PgPort -U $PgUser -d $PgDb --format=plain --no-owner --no-acl -f $outFile
if ($LASTEXITCODE -ne 0) {
  Write-Error "pg_dump failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}

Compress-Archive -Path $outFile -DestinationPath "${outFile}.zip" -Force
Remove-Item $outFile -Force

$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "thuytoc_*.zip" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force
Write-Host "Backup completed: ${outFile}.zip"
