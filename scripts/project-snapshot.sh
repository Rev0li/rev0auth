#!/usr/bin/env bash
# project-snapshot.sh — archive datée du dernier commit. Fichiers suivis par Git
# seulement : jamais de .env, de .secrets ni de node_modules.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_FILE="$ROOT_DIR/backups/rev0auth-snapshot-$(date +%Y%m%d-%H%M%S).tar.gz"

mkdir -p "$ROOT_DIR/backups"
git -C "$ROOT_DIR" archive --format=tar.gz -o "$OUT_FILE" HEAD

echo "Snapshot: $OUT_FILE"
