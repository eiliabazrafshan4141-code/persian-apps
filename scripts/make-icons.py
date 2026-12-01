#!/usr/bin/env python3
"""Draw the six home-screen icons. Full-bleed color, glyph kept in the maskable safe zone."""
import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SIZE = 512
WHITE = (255, 255, 255, 255)


def base(hex_color):
    rgb = tuple(int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    im = Image.new("RGBA", (SIZE, SIZE), rgb + (255,))
    overlay = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    d.ellipse((28, 18, 484, 474), fill=(255, 255, 255, 24))
    im = Image.alpha_composite(im, overlay)
    return im, ImageDraw.Draw(im)


def line(draw, pts, width=28):
    draw.line(pts, fill=WHITE, width=width, joint="curve")


def save(im, folder):
    folder = ROOT / folder
    folder.mkdir(parents=True, exist_ok=True)
    rgb = im.convert("RGB")
    rgb.save(folder / "icon-512.png", optimize=True)
    rgb.resize((192, 192), Image.Resampling.LANCZOS).save(folder / "icon-192.png", optimize=True)
    rgb.resize((180, 180), Image.Resampling.LANCZOS).save(folder / "icon-180.png", optimize=True)


def checklist(draw):
    rows = (150, 248, 346)
    for i, y in enumerate(rows):
        draw.rounded_rectangle((132, y, 196, y + 64), radius=16, outline=WHITE, width=10)
        line(draw, [(236, y + 32), (380, y + 32)], 16)
        if i < 2:
            line(draw, [(146, y + 34), (160, y + 50), (184, y + 22)], 8)


def code(draw):
    line(draw, [(210, 150), (132, 256), (210, 362)], 30)
    line(draw, [(302, 150), (380, 256), (302, 362)], 30)
    line(draw, [(278, 168), (234, 344)], 18)


def alarm(draw):
    draw.ellipse((146, 126, 366, 346), outline=WHITE, width=18)
    line(draw, [(256, 236), (256, 176)], 16)
    line(draw, [(256, 236), (312, 262)], 16)
    draw.ellipse((248, 228, 266, 246), fill=WHITE)
    line(draw, [(168, 132), (132, 96)], 18)
    line(draw, [(344, 132), (380, 96)], 18)
    line(draw, [(196, 372), (316, 372)], 16)


def coins(draw):
    green = (4, 120, 87, 255)
    for y in (286, 214, 142):
        draw.ellipse((148, y, 364, y + 108), fill=WHITE)
        draw.ellipse((178, y + 22, 334, y + 86), outline=green, width=8)


def flag(draw):
    line(draw, [(196, 128), (196, 392)], 18)
    draw.polygon([(196, 140), (360, 196), (196, 258)], fill=WHITE)
    line(draw, [(160, 392), (300, 392)], 16)


def star(draw, cx, cy, r):
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.42
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=WHITE)


def horizon(draw):
    draw.polygon([(96, 372), (196, 214), (250, 292), (330, 156), (430, 372)], fill=WHITE)
    star(draw, 330, 108, 28)


def favicon():
    im = Image.new("RGB", (512, 512), (29, 26, 23))
    d = ImageDraw.Draw(im)
    colors = ["#0F766E", "#4F46E5", "#C2410C", "#047857", "#E11D48", "#1D4ED8"]
    spots = [(156, 176), (256, 176), (356, 176), (156, 312), (256, 312), (356, 312)]
    for color, (x, y) in zip(colors, spots):
        rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
        d.rounded_rectangle((x - 36, y - 36, x + 36, y + 36), radius=18, fill=rgb)
    im.resize((192, 192), Image.Resampling.LANCZOS).save(ROOT / "favicon.png", optimize=True)


def main():
    icons = [
        ("roozmareh", "#0F766E", checklist),
        ("tosee", "#4F46E5", code),
        ("bidari", "#C2410C", alarm),
        ("hazineh", "#047857", coins),
        ("ahdaf-kotah", "#E11D48", flag),
        ("ahdaf-boland", "#1D4ED8", horizon),
    ]
    for folder, color, draw_fn in icons:
        im, draw = base(color)
        draw_fn(draw)
        save(im, folder)
    favicon()
    print("icons written")


if __name__ == "__main__":
    main()
