#!/usr/bin/env python3
"""Draw the macOS disk-image window background: an arrow from the app to Applications.

Run from the repository root:  python3 scripts/make_dmg_background.py
Output: src-tauri/dmg/background.png, 1320x800 at 144 dpi (a 660x400 point window).
Icon positions live in src-tauri/dmg/DS_Store; keep the arrow between them.
"""
from __future__ import annotations

import struct
import zlib
from pathlib import Path

WIDTH, HEIGHT = 1320, 800
BACKGROUND = (245, 247, 250)
ARROW = (120, 134, 156)
# Arrow in pixels: a shaft, then a triangular head, centred on the icon row.
CENTRE_Y = 370
SHAFT = (560, 736)
SHAFT_HALF = 9
HEAD_LENGTH = 52
HEAD_HALF = 38


def covers(x: float, y: float) -> bool:
    dy = abs(y - CENTRE_Y)
    if SHAFT[0] <= x <= SHAFT[1]:
        return dy <= SHAFT_HALF
    if SHAFT[1] < x <= SHAFT[1] + HEAD_LENGTH:
        return dy <= HEAD_HALF * (SHAFT[1] + HEAD_LENGTH - x) / HEAD_LENGTH
    return False


def pixel(x: int, y: int) -> tuple[int, int, int]:
    hits = sum(covers(x + sx / 4, y + sy / 4) for sx in range(4) for sy in range(4))
    return tuple(round(b + (a - b) * hits / 16) for a, b in zip(ARROW, BACKGROUND))  # type: ignore[return-value]


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


def main() -> None:
    plain = b"\x00" + bytes(BACKGROUND) * WIDTH
    rows = []
    for y in range(HEIGHT):
        if abs(y - CENTRE_Y) > HEAD_HALF + 1:
            rows.append(plain)
            continue
        rows.append(b"\x00" + b"".join(bytes(pixel(x, y)) for x in range(WIDTH)))
    header = struct.pack(">IIBBBBB", WIDTH, HEIGHT, 8, 2, 0, 0, 0)
    dpi_144 = struct.pack(">IIB", 5669, 5669, 1)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"pHYs", dpi_144)
        + chunk(b"IDAT", zlib.compress(b"".join(rows), 9))
        + chunk(b"IEND", b"")
    )
    out = Path(__file__).resolve().parents[1] / "src-tauri" / "dmg" / "background.png"
    out.write_bytes(png)
    print(f"Wrote {out} ({len(png)} bytes)")


if __name__ == "__main__":
    main()
