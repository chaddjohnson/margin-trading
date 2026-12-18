#!/usr/bin/bash
# MSD1 A05A preparation: the campaign tool's full acceptance matrix, then the RF1 regression, on the final committed
# tool, sequentially (both use the shared acceptance slices; never concurrently). Niced, idle I/O. Synthetic only.
# usage: run_final_acceptance.sh EVIDENCE_DIR
E="$1"
R=/home/chad/projects/margin-trading
mkdir -p "$E/acceptance" "$E/rf1"
date -u +%FT%TZ > "$E/started.txt"
cd "$R" || exit 2
/usr/bin/python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence "$E/acceptance" > "$E/acceptance/console.output.txt" 2>&1
a=$?
echo "acceptance exit=$a" >> "$E/exits.txt"
/usr/bin/python3 -I -B tools/campaign/acceptance/rf1_regression.py --evidence "$E/rf1" > "$E/rf1/console.output.txt" 2>&1
r=$?
echo "rf1 exit=$r" >> "$E/exits.txt"
date -u +%FT%TZ > "$E/ended.txt"
exit $(( a != 0 || r != 0 ))
