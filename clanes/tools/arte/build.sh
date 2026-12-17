#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
D=/home/jdiaz/proyectos/entregas/equipo/clanes
export TMPDIR="${2:-$D/v1-tmp}/edran"
mkdir -p "$TMPDIR" assets/edran
/home/jdiaz/.local/bin/blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/arte/edran.py -- "${1:-$D/concepto-2d/concepto-3.png}" "$TMPDIR"
node tools/arte/export.mjs "$TMPDIR"
