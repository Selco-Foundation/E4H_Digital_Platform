#!/usr/bin/env bash
# Strips base64 images/video and long SVG paths from the HTML prototype so it
# can be grepped cheaply. Prints the output folder.
# Usage: extract_prototype.sh [prototype.html] [out_dir]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="${1:-$here/../../../../../../E4H-Design/E4H/E4H-Prototype.html}"
out="${2:-${TMPDIR:-/tmp}/new-ui-prototype}"
mkdir -p "$out"
sed -E 's#data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+#DATAURI#g; s/d:"M[^"]{200,}"/d:"PATH"/g' "$src" \
  | awk 'length($0) > 20000 { print substr($0, 1, 200) " ...[trimmed]"; next } { print }' > "$out/proto.html"
start=$(grep -n '^<script>' "$out/proto.html" | head -1 | cut -d: -f1)
tail -n +"$start" "$out/proto.html" > "$out/app.js"
echo "$out (proto.html = CSS + markup, app.js = screens + logic)"
