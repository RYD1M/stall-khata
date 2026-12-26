"""Draws the app icon (a red khata ledger with ruled lines) without any image library."""
import pathlib, struct, zlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "app" / "icons"
RED, DARK, PAPER, INK = (155, 28, 46), (116, 18, 31), (255, 255, 255), (28, 26, 34)


def colour(x, y):  # x, y in 0..1; artwork stays inside the maskable safe zone
    if .27 <= x <= .75 and .22 <= y <= .78:
        if x < .35: return DARK
        for i, end in enumerate((.68, .60, .68)):
            if abs(y - (.36 + i * .11)) < .016 and .42 <= x <= end: return INK
        if abs(y - .69) < .024 and .42 <= x <= .68: return RED
        return PAPER
    return RED


ANDROID = OUT.parent.parent / "android" / "app" / "src" / "main" / "res" / "mipmap-xxxhdpi" / "icon.png"

for size in (180, 192, 512):
    s = 3
    rows = bytearray()
    for py in range(size):
        rows.append(0)
        for px in range(size):
            c = [colour((px + (i + .5) / s) / size, (py + (j + .5) / s) / size) for i in range(s) for j in range(s)]
            rows += bytes(sum(v[k] for v in c) // len(c) for k in range(3))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    png = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b""))
    OUT.joinpath(f"icon-{size}.png").write_bytes(png)
    if size == 192: ANDROID.write_bytes(png)
