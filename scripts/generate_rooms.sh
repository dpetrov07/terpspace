#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
venv=/tmp/umd-pdf-venv
if [[ ! -x "$venv/bin/python" ]] || ! "$venv/bin/python" -c 'import pymupdf' >/dev/null 2>&1; then
  python3 -m venv "$venv"
  "$venv/bin/python" -m pip install -r scripts/requirements-plans.txt
fi

"$venv/bin/python" scripts/building_pipeline.py floor_plans/pyon-chen/building.json --publish
