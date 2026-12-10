#!/usr/bin/env python3
"""Downsample yantianzong-hd 8x rig grids to 1:1 native pixel sprites with binary alpha."""

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parent.parent / "skins" / "yantianzong" / "hd"


def keep_connected_foreground(arr: np.ndarray, min_component_pixels: int = 8) -> np.ndarray:
    h, w = arr.shape[:2]
    vis = np.zeros((h, w), dtype=bool)
    out = arr.copy()
    out[..., 3] = np.where(out[..., 3] >= 128, 255, 0)
    comps = []
    for y in range(h):
        for x in range(w):
            if out[y, x, 3] > 0 and not vis[y, x]:
                q = deque([(x, y)])
                vis[y, x] = True
                pts = []
                while q:
                    cx, cy = q.popleft()
                    pts.append((cx, cy))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            if dx == 0 and dy == 0:
                                continue
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and not vis[ny, nx] and out[ny, nx, 3] > 0:
                                vis[ny, nx] = True
                                q.append((nx, ny))
                comps.append(pts)
    for pts in comps:
        if len(pts) < min_component_pixels:
            for cx, cy in pts:
                out[cy, cx, :] = 0
    return out


def export_layer(name: str) -> tuple[int, int]:
    src = HERE / f"{name}-grid.png"
    grid = np.array(Image.open(src).convert("RGBA"))
    down = grid[4::8, 4::8]
    clean = keep_connected_foreground(down, min_component_pixels=8 if name == "body" else 12)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    Image.fromarray(clean, "RGBA").save(OUT_DIR / f"{name}.png", optimize=True)
    return clean.shape[1], clean.shape[0]


if __name__ == "__main__":
    bw, bh = export_layer("body")
    cw, ch = export_layer("collar")
    print(f"Exported yantianzong: body={bw}x{bh}, collar={cw}x{ch} -> {OUT_DIR}")
