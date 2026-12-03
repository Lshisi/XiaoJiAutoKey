#!/bin/zsh
set -eu
cd "${0:A:h}"
exec python3 ../fluxtoken-image.py --name chunyang-desk-pose --brief concept.txt \
    --image ../chunyang-pixel/chunyang-master.png --image ../chunyang-pixel/B-glance.png "$@"
