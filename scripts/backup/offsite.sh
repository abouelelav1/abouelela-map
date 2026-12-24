#!/usr/bin/env bash
# Encrypted copy of the database outside Supabase. Run by .github/workflows/offsite-backup.yml.
#   offsite.sh dump   <out.gpg>           needs DB_URL and BACKUP_PASSPHRASE
#   offsite.sh verify <in.gpg>            decrypts and lists the archive; fails if it is not a real dump
#   offsite.sh restore <in.gpg> <db_url>  into an EMPTY database, never the live one
# The repository and its logs are public: never print DB_URL, data or row counts here.
set -euo pipefail
umask 077

crypt() { gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$BACKUP_PASSPHRASE"; }

: "${BACKUP_PASSPHRASE:?missing}"
[ "${#BACKUP_PASSPHRASE}" -ge 20 ] || { echo 'BACKUP_PASSPHRASE must be 20 characters or more' >&2; exit 1; }

case "${1:-}" in
  dump)
    : "${DB_URL:?missing}"
    # public: app data. auth: accounts and password hashes. backup.* holds copies of the same rows.
    pg_dump "$DB_URL" --format=custom --no-owner --no-privileges --schema=public --schema=auth \
      | crypt --symmetric --cipher-algo AES256 --output "$2"
    ;;
  verify)
    list=$(crypt --decrypt "$2" | pg_restore --list)
    for table in 'public profiles' 'public wallets' 'auth users'; do
      grep -q "TABLE DATA $table " <<<"$list" || { echo "backup is missing $table" >&2; exit 1; }
    done
    echo 'backup verified'
    ;;
  restore)
    crypt --decrypt "$2" | pg_restore --no-owner --no-privileges --exit-on-error --dbname "$3"
    ;;
  *) echo 'usage: offsite.sh dump|verify|restore' >&2; exit 2 ;;
esac
