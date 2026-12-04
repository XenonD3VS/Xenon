#!/usr/bin/env bash
# ---------------------------------------------------------------------------
#  Sestaví verzi s databází (xenon_phone_sql) ze základní verze (xenon_phone)
#  a zabalí obě do dist/*.zip.
#
#  Jediný rozdíl mezi verzemi je úložný ovladač server/storage.lua
#  (JSON soubory vs. oxmysql) a fxmanifest.lua – vše ostatní je společné,
#  takže se upravuje jen xenon_phone/ a tenhle skript zbytek dorovná.
# ---------------------------------------------------------------------------
set -euo pipefail
cd "$(dirname "$0")"

BASE=xenon_phone
SQL=xenon_phone_sql
DIST=dist

[ -f "$SQL/server/storage.lua" ] || { echo "Chybí $SQL/server/storage.lua (MySQL ovladač)"; exit 1; }

# 1) zkopírovat společné soubory (vše kromě úložiště, dat a manifestu)
tmp=$(mktemp -d)
cp "$SQL/server/storage.lua" "$tmp/storage.lua"
rm -rf "$SQL"
mkdir -p "$SQL"
tar -C "$BASE" --exclude='./data' --exclude='./server/storage.lua' --exclude='./fxmanifest.lua' -cf - . | tar -C "$SQL" -xf -
cp "$tmp/storage.lua" "$SQL/server/storage.lua"
rm -rf "$tmp"

# 2) manifest pro verzi s databází (oxmysql jako závislost)
sed -e "s/(bez databáze \/ JSON úložiště)/(MySQL \/ oxmysql)/" \
    -e "s/^server_scripts {/server_scripts {\n    '@oxmysql\/lib\/MySQL.lua',/" \
    "$BASE/fxmanifest.lua" > "$SQL/fxmanifest.lua"
printf "\ndependency 'oxmysql'\n" >> "$SQL/fxmanifest.lua"

# 3) v configu nemají smysl volby JSON úložiště
sed -i -e '/(jen verze bez DB)/d' \
       -e 's/^Config.Storage = {$/Config.Storage = {          -- verze s DB: tabulky se vytvoří a doplní samy přes oxmysql/' \
       "$SQL/config.lua"

# 4) ZIPy (složka v ZIPu = název resource)
mkdir -p "$DIST"
rm -f "$DIST/xenon_phone.zip" "$DIST/xenon_phone_sql.zip"
zip -qr -X "$DIST/xenon_phone.zip" "$BASE" -x '*/data/*.json' '*/data/media/*.txt' '*.DS_Store'
stage=$(mktemp -d)
cp -r "$SQL" "$stage/xenon_phone"           # resource se jmenuje stejně – exporty xenon_phone fungují v obou verzích
( cd "$stage" && zip -qr -X "$OLDPWD/$DIST/xenon_phone_sql.zip" xenon_phone -x '*.DS_Store' )
rm -rf "$stage"

echo "Hotovo:"
ls -lh "$DIST"/*.zip
