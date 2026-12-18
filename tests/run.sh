#!/usr/bin/env bash
# Lance tous les tests de l'appli.
# Première fois :  pip install pytest playwright pillow && python -m playwright install chromium && npm install
set -e
cd "$(dirname "$0")"
python -m pytest -q "$@"
