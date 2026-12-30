#!/usr/bin/env bash
# gen_secret.sh — complète .env : génère les secrets absents, ne touche jamais à
# ceux qui existent (dans .env ou .secrets) et n'affiche aucune valeur.
# Changer un secret : effacer sa ligne, puis relancer. Exception,
# POSTGRES_PASSWORD : à changer aussi dans la base (ALTER USER), et dans DATABASE_URL.
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/.env"
SECRETS_FILE="$ROOT/.secrets" # exigé par docker-compose.yml, lu après .env

touch "$ENV_FILE" "$SECRETS_FILE"
chmod 600 "$ENV_FILE" "$SECRETS_FILE"

# Valeur en vigueur : .secrets l'emporte sur .env, comme dans Docker Compose
value_of() {
    local file line
    for file in "$SECRETS_FILE" "$ENV_FILE"; do
        line=$(grep -E "^$1=" "$file" | tail -1) || continue
        line=${line#*=}
        line=${line#[\"\']}
        printf '%s' "${line%[\"\']}"
        return
    done
}

# ensure CLE valeur : ajoute la clé si elle est absente ou vide
ensure() {
    if [[ -n "$(value_of "$1")" ]]; then
        echo "  $1 : gardé"
        return
    fi
    local file="$ENV_FILE"
    # Ligne vide dans .secrets : elle masquerait celle de .env
    grep -qE "^$1=" "$SECRETS_FILE" && file="$SECRETS_FILE"
    sed -i "/^$1=/d" "$file"
    [[ -s "$file" && -n "$(tail -c1 "$file")" ]] && echo >> "$file"
    printf "%s='%s'\n" "$1" "$2" >> "$file"
    echo "  $1 : créé"
}

ensure POSTGRES_PASSWORD  "$(openssl rand -hex 24)"
ensure DATABASE_URL       "postgres://postgres:$(value_of POSTGRES_PASSWORD)@postgres:5432/rev0auth"
ensure BETTER_AUTH_SECRET "$(openssl rand -hex 32)"
ensure SONGSURF_URL       "http://localhost:9000"

echo "Prêt. Ensuite : make launch-all, puis make admin-setup PSEUDO=<pseudo>"
