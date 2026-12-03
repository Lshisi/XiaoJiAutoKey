#!/bin/zsh
set -eu
cd "${0:A:h}"
exec python3 ../fluxtoken-image.py --name chunyang-refined --brief repaint-brief.txt \
    --image chunyang-d-attentive.png "$@"
