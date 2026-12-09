#!/usr/bin/env python3
"""Export crisp 1:1 pixel-grid Shaolin body and collar layers from the 8x grid sources."""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SKIN = HERE.parents[1] / "skins" / "shaolin" / "hd"
SCALE = 8


def downsample_grid(path: Path) -> np.ndarray:
    rgba = np.array(Image.open(path).convert("RGBA"))
    h, w, _ = rgba.shape
    if h % SCALE or w % SCALE:
        raise ValueError(f"{path.name}: expected multiple of {SCALE}, got {w}x{h}")
    return rgba[SCALE // 2 :: SCALE, SCALE // 2 :: SCALE].copy()


def clean_collar(rgba: np.ndarray) -> np.ndarray:
    """Strip exterior belly/fur fringe outside the closed dark outline of beads and cape."""
    out = rgba.copy()
    h, w, _ = out.shape
    opaque = out[:, :, 3] > 0
    r = out[:, :, 0].astype(int)
    g = out[:, :, 1].astype(int)
    b = out[:, :, 2].astype(int)
    outline = opaque & (r < 115) & (g < 80) & (b < 60)
    # Exterior fringe is pale belly white/pink (b >= 120) or outer flank yellow (r > 195, g > 150).
    traversable = opaque & (~outline) & ((b >= 120) | ((r > 195) & (g > 150)))

    visited = np.zeros((h, w), dtype=bool)
    queue = deque()
    for y in range(h):
        for x in range(w):
            if not opaque[y, x]:
                visited[y, x] = True
                queue.append((x, y))
    while queue:
        x, y = queue.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not visited[ny, nx] and traversable[ny, nx]:
                visited[ny, nx] = True
                queue.append((nx, ny))

    # Also clear the narrow yellow flank sliver trapped between the cape's front hem and back fold,
    # plus 1-pixel stray flank-outline dots outside the beads/cape contour.
    for y in range(72, 77):
        for x in range(70, 76):
            if opaque[y, x] and not outline[y, x] and r[y, x] > 165 and g[y, x] > 110:
                visited[y, x] = True
    out[visited] = 0

    # Drop isolated 1px outline specks that have no 4-connected opaque neighbor.
    kept = out[:, :, 3] > 0
    for _ in range(2):
        removed = False
        for y in range(h):
            for x in range(w):
                if not kept[y, x]:
                    continue
                neighbors = sum(
                    1
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                    if 0 <= x + dx < w and 0 <= y + dy < h and kept[y + dy, x + dx]
                )
                if neighbors == 0:
                    out[y, x] = 0
                    kept[y, x] = False
                    removed = True
        if not removed:
            break
    # Clear stray body-outline pixels at the outer left edge of the beads and bottom-right corner.
    for x, y in ((5, 51), (6, 52), (14, 57), (78, 76)):
        if 0 <= x < w and 0 <= y < h:
            out[y, x] = 0

    # Strip the dark reddish-brown back-fold lining at the bottom-right corner of the cape from
    # the foreground collar layer. That back lining already exists on body.png behind the hand,
    # so removing it here sandwiches the right arm naturally INSIDE the cape (in front of the
    # dark back lining, behind the front lotus panel and its gold hem).
    lining_cut_x = {70: 81, 71: 79, 72: 77, 73: 74, 74: 73, 75: 73, 76: 73}
    for y, start_x in lining_cut_x.items():
        if 0 <= y < h:
            out[y, start_x:] = 0
    return out


def main() -> None:
    SKIN.mkdir(parents=True, exist_ok=True)
    body = downsample_grid(HERE / "body-grid.png")
    collar = clean_collar(downsample_grid(HERE / "collar-grid.png"))
    Image.fromarray(body).save(SKIN / "body.png", optimize=True)
    Image.fromarray(collar).save(SKIN / "collar.png", optimize=True)
    print(f"Exported body.png ({body.shape[1]}x{body.shape[0]}) and cleaned collar.png ({int((collar[:,:,3]>0).sum())} opaque px)")


if __name__ == "__main__":
    main()
