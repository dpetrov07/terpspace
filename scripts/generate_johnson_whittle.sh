#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" == "--if-missing" && -f src/data/generated/johnson-whittle-room-catalog.ts ]]; then
  exit 0
fi
venv=/tmp/umd-pdf-venv
if [[ ! -x "$venv/bin/python" ]]; then
  python3 -m venv "$venv"
  "$venv/bin/pip" install -r scripts/requirements-plans.txt
fi
"$venv/bin/python" scripts/building_pipeline.py floor_plans/johnsonwittle/building.json
"$venv/bin/python" scripts/generate_auto_rooms.py floor_plans/johnsonwittle/building.json --floors 2 3 4 5 6
