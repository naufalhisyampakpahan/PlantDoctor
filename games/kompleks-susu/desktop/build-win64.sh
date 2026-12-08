#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=45.6.1
hash=e7677a96d51a3c6f4eb6b3d9fc68600f50720e31b9d9ce2f5afab1bbe091348d
release="electron-v${version}-win32-x64.zip"
out="${1:-../plantdoctor-windows}"
cache="${ELECTRON_CACHE:-../plant-win-cache}"
mkdir -p "$out" "$cache"
out="$(cd "$out" && pwd)"
mkdir -p "$cache"
archive="$cache/$release"
if ! printf '%s  %s\n' "$hash" "$archive" | sha256sum -c --status; then
  curl --fail --location --retry 2 --max-time 120 "https://github.com/electron/electron/releases/download/v${version}/$release" -o "$archive.download"
  printf '%s  %s\n' "$hash" "$archive.download" | sha256sum -c
  mv "$archive.download" "$archive"
fi
work="$(mktemp -d /tmp/plant-win.XXXXXX)"
trap 'rm -rf "$work"' EXIT
app="$work/PlantDoctor"
mkdir "$app"
unzip -q "$archive" -d "$app"
mv "$app/electron.exe" "$app/PlantDoctor.exe"
mkdir -p "$app/resources/app/dist" "$app/resources/app/desktop"
cp dist/index.html dist/style.css dist/game.js "$app/resources/app/dist/"
cp desktop/main.cjs "$app/resources/app/desktop/"
printf '{ "name": "plantdoctor-shift-operator", "version": "0.3.0", "main": "desktop/main.cjs", "private": true }\n' > "$app/resources/app/package.json"
cat > "$app/BACA-DULU.txt" <<'TXT'
PlantDoctor: Shift Operator | Windows x64
Ekstrak seluruh ZIP, buka folder PlantDoctor, lalu klik PlantDoctor.exe.
Game offline. Build prototipe ini belum ditandatangani.
WASD berjalan. Klik area permainan untuk membidik dengan mouse.
E memakai alat di depan. Esc melepas kursor atau menutup panel. P menjeda dari lantai.
Mulai shift = orientasi HX. Pilih Kompleks susu · Shift 01 untuk pabrik susu.
Kompleks susu · Shift 02 membuka lab mutu, gudang dingin, dan pendingin bersama.
Pilih Pengaturan → Tes suara untuk memeriksa output di Windows.
Lihat AUDIT-SHIFT-01.txt untuk daftar uji perangkat.
Untuk Shift 02 gunakan AUDIT-SHIFT-02.txt.
Ini simulasi untuk belajar, bukan prosedur operasi pabrik nyata.
TXT
cp docs/audit-shift-01.txt "$app/AUDIT-SHIFT-01.txt"
cp docs/audit-shift-02.txt "$app/AUDIT-SHIFT-02.txt"
cp docs/dairy-visual-sources.md "$app/ACUAN-VISUAL.md"
file "$app/PlantDoctor.exe" | grep 'PE32+.*x86-64'
(cd "$work" && zip -q -r -6 "$work/PlantDoctor-Windows-x64.zip" PlantDoctor)
unzip -tq "$work/PlantDoctor-Windows-x64.zip"
mv "$work/PlantDoctor-Windows-x64.zip" "$out/"
(cd "$out" && sha256sum PlantDoctor-Windows-x64.zip > PlantDoctor-Windows-x64.sha256)
ls -lh "$out/PlantDoctor-Windows-x64.zip"
