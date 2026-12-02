#!/bin/bash
# MSD1-A01 (executed 2026-12-02): downloads the four missing symbols (Alpaca SIP, 1Min, raw) 2016-01-04 → 2026-10-30, sequentially.
cd /home/chad/projects/margin-trading || exit 1
set -a; . ./.env; set +a
for s in COPX ITB DE DIS; do
  echo "start $s $(date -u +%FT%TZ)"
  OUTPUT_DIR=data scripts/download.sh "$s" 2016-01-04 2026-10-30; rc=$?
  echo "end $s rc=$rc $(date -u +%FT%TZ) rows=$(wc -l < data/$s.csv 2>/dev/null)"
  [ $rc -eq 0 ] || exit $rc
done
echo "ALL DONE $(date -u +%FT%TZ)"
