#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
stamp=src/data/generated/.rooms-build-stamp
if [[ "${1:-}" == "--if-missing" && -f src/data/generated/room-catalog.ts && -f floor_plans/pyon-chen-coverage.json && -f "$stamp" ]]; then
  if [[ -z "$(find floor_plans -maxdepth 1 \( -name 'pyonchen*.pdf' -o -name 'room_inventory.json' -o -name 'pyon-chen-facilities-areas.json' \) -newer "$stamp" -print -quit)" &&
        -z "$(find floor_plans/traces -name 'pyon-chen-*.json' -newer "$stamp" -print -quit)" ]]; then
    exit 0
  fi
fi

venv=/tmp/umd-pdf-venv
if [[ ! -x "$venv/bin/python" ]] || ! "$venv/bin/python" -c 'import pymupdf' >/dev/null 2>&1; then
  python3 -m venv "$venv"
  "$venv/bin/python" -m pip install -r scripts/requirements-plans.txt
fi

"$venv/bin/python" scripts/room_pipeline.py build --no-preview
for room in 1207 1148; do
  "$venv/bin/python" scripts/plan_geometry.py convert "floor_plans/traces/pyon-chen-$room.json" --out "src/data/generated/pyon-chen-$room.ts"
done
"$venv/bin/python" scripts/coverage_report.py
touch "$stamp"
