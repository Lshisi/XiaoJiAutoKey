#!/usr/bin/env python3
"""Export native 1:1 pixel-art HD sprites for 纯阳 (88x98) from 8x source grids."""

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parent.parent / "skins" / "chunyang" / "hd"

GRID_STEP = 8
EXPECTED_SIZE = (88, 98)


def keep_connected_foreground(arr: np.ndarray, min_size: int = 8) -> np.ndarray:
    """Drop tiny stray specs outside connected foreground components."""
    h, w = arr.shape[:2]
    fg = arr[:, :, 3] >= 128
    out = np.zeros_like(arr)
    visited = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if not fg[y, x] or visited[y, x]:
                continue
            q = deque([(y, x)])
            visited[y, x] = True
            comp = []
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
            if len(comp) >= min_size:
                for cy, cx in comp:
                    out[cy, cx] = arr[cy, cx]
                    out[cy, cx, 3] = 255
    return out


def export_grid(src_name: str, dst_name: str) -> None:
    src_path = HERE / src_name
    img = np.array(Image.open(src_path).convert("RGBA"))
    offset = GRID_STEP // 2
    sprite = img[offset::GRID_STEP, offset::GRID_STEP]
    if (sprite.shape[1], sprite.shape[0]) != EXPECTED_SIZE:
        raise ValueError(
            f"{src_name} downsampled to {(sprite.shape[1], sprite.shape[0])}, expected {EXPECTED_SIZE}"
        )
    clean = keep_connected_foreground(sprite)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dst_path = OUT_DIR / dst_name
    Image.fromarray(clean).save(dst_path, optimize=True)
    print(f"Exported {dst_path.relative_to(HERE.parent.parent)} ({clean.shape[1]}x{clean.shape[0]})")


def main() -> None:
    export_grid("body-grid.png", "body.png")
    export_grid("collar-grid.png", "collar.png")


if __name__ == "__main__":
    main()
