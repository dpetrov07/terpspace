#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
venv=/tmp/umd-pdf-venv
if [[ ! -x "$venv/bin/python" ]]; then
  python3 -m venv "$venv"
  "$venv/bin/pip" install -r scripts/requirements-plans.txt
fi
"$venv/bin/python" scripts/building_pipeline.py floor_plans/johnson-whittle/building.json --publish
