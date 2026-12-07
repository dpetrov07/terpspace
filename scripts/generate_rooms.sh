#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if [[ "${1:-}" == "--if-missing" && -f src/data/generated/room-catalog.ts && -f floor_plans/pyon-chen-coverage.json && src/data/generated/room-catalog.ts -nt scripts/room_pipeline.py && src/data/generated/room-catalog.ts -nt scripts/plan_geometry.py && src/data/generated/room-catalog.ts -nt scripts/room_template.py && src/data/generated/room-catalog.ts -nt scripts/geometry_templates.py ]]; then
  exit 0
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
