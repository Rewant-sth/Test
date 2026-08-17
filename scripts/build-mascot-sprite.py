#!/usr/bin/env python3
"""Build the Arena mascot sprite sheet from the source pose sheet.

Run by hand; the output is committed, so nobody needs Python unless they regenerate:

    python3 scripts/build-mascot-sprite.py

Source: quize-assets/animation-character.png — a 6x4 grid of 24 poses, 1536x1024, tiling at
exactly 256x256.

## Why these sprites keep their white background

The obvious build cuts the character out to transparency. It does not work here, and the
reason is worth recording so nobody spends an afternoon rediscovering it.

The characters wear white trainers. Measured against the source, the white of the shoes is
250-255 per channel and the background is *also* 250-255 — the same value — and the two are
connected, because the shoe has no dark outline where it meets the background. A flood fill
from the edges therefore walks straight into the shoes and hollows them out. Raising the
threshold does not separate them either: at `>246` the figure stops being one shape and
shatters into 36 fragments instead of 1.

So the background is not removed; it is *normalised*. Every cell is flattened to pure white,
which also erases the grey rounded border the source draws around each pose, and the app shows
the sprite inside a white circular plate. On a dark card that reads as a sticker, which is a
deliberate look rather than a workaround for a bad cut-out — and it means every pose renders
exactly as it was drawn, shoes included.

Writes:
    public/mascot/mascot.webp   the packed 6x2 sheet the app uses
    a contact sheet (MASCOT_CONTACT, default /tmp/mascot-contact.png) for eyeballing framing
"""
from __future__ import annotations

import os
from collections import deque

from PIL import Image

SOURCE = "quize-assets/animation-character.png"
OUT = "public/mascot/mascot.webp"
CELL = 256

# Poses actually used, in the order they are packed into the output sheet. Only these ship —
# the other twelve in the source are dead weight on a phone. Source coordinates are (col, row)
# into the 6x4 grid; the output is 6x2 in exactly this order.
POSES = [
    ("idle", 0, 0),        # waving hello
    ("thinking", 1, 0),    # hand on chin, "?"
    ("correct", 2, 0),     # jumping, confetti
    ("wrong", 3, 0),       # hands on cheeks, "!"
    ("streak", 4, 0),      # thumbs up, wink
    ("hint", 0, 1),        # lightbulb
    ("hero", 1, 1),        # cape
    ("running", 2, 1),     # running with backpack
    ("trophy", 4, 1),      # holding the trophy up
    ("study", 3, 2),       # owl reading
    ("searching", 1, 2),   # robot with magnifier
    ("champion", 5, 3),    # trophy high-fiving the boy
]

COLUMNS = 6
BACKGROUND_MIN = 200  # min(r,g,b) above this is background, while filling in from the edges
WHITE = (255, 255, 255)


def flatten_background(cell: Image.Image) -> tuple[Image.Image, tuple[int, int, int, int]]:
    """Paint the background pure white and report the figure's bounding box.

    The fill runs inward from every edge pixel, so it reaches the margin and the grey rounded
    border but stops at the character. What it touches becomes pure white; what it does not is
    the figure — including the shoes, which is the entire point of not going further.
    """
    out = cell.copy()
    px = out.load()
    w, h = out.size

    seen = [[False] * w for _ in range(h)]
    queue: deque[tuple[int, int]] = deque()
    for x in range(w):
        queue.append((x, 0))
        queue.append((x, h - 1))
    for y in range(h):
        queue.append((0, y))
        queue.append((w - 1, y))

    while queue:
        x, y = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y][x]:
            continue
        r, g, b = px[x, y][:3]
        if min(r, g, b) <= BACKGROUND_MIN:
            continue
        seen[y][x] = True
        px[x, y] = WHITE
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    return out, figure_box(seen, w, h)


def figure_box(background: list[list[bool]], w: int, h: int) -> tuple[int, int, int, int]:
    """Bounding box of the pose, ignoring art that has bled in from the neighbouring cell.

    The source characters overflow their 256px cells slightly, so the feet of the pose above
    appear along the top edge of the one below. Taking a naive bounding box swallows them,
    which shrinks the real figure to fit and leaves a pair of disembodied shoes hovering over
    it — visible immediately on the contact sheet.

    The rule that separates them: bled-in art sits entirely *above* the pose, in the strip the
    neighbouring character's feet stick into. Anything whose bottom edge is above the top of
    the largest component is therefore not part of this pose and is dropped.

    Size alone is not enough — some bled feet are several hundred pixels, larger than a speck —
    and "touches the top edge" is not enough either, since the flood fill can leave a one-pixel
    white line above them. Position relative to the figure is what actually distinguishes them.

    Everything else is kept, which matters because the "?", the "!", the lightbulb and the
    confetti are all separate from the body and all belong to the pose.
    """
    seen_component = [[False] * w for _ in range(h)]
    kept: list[tuple[int, int, int, int]] = []

    for sy in range(h):
        for sx in range(w):
            if background[sy][sx] or seen_component[sy][sx]:
                continue

            stack = [(sx, sy)]
            seen_component[sy][sx] = True
            pixels = 0
            x0 = x1 = sx
            y0 = y1 = sy
            touches_edge = False

            while stack:
                x, y = stack.pop()
                pixels += 1
                x0, x1 = min(x0, x), max(x1, x)
                y0, y1 = min(y0, y), max(y1, y)
                if x == 0 or y == 0 or x == w - 1 or y == h - 1:
                    touches_edge = True
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen_component[ny][nx] and not background[ny][nx]:
                        seen_component[ny][nx] = True
                        stack.append((nx, ny))

            if touches_edge and pixels < 60:
                continue
            kept.append((pixels, x0, y0, x1 + 1, y1 + 1))

    if not kept:
        return (0, 0, w, h)

    # The body, and the line above which nothing belongs to this pose.
    anchor = max(kept, key=lambda c: c[0])
    anchor_top = anchor[2]

    parts = [c for c in kept if c[4] > anchor_top]

    return (
        min(c[1] for c in parts),
        min(c[2] for c in parts),
        max(c[3] for c in parts),
        max(c[4] for c in parts),
    )


def frame(cell: Image.Image) -> Image.Image:
    """Trim to the figure and re-centre it on a white cell.

    Every pose ends up in one frame with its feet on the same line, so switching pose does not
    make the character hop — the source cells are framed inconsistently and that shows badly
    when the pose changes in place.
    """
    flattened, box = flatten_background(cell)
    figure = flattened.crop(box)
    fw, fh = figure.size

    # A little breathing room, and the character never scaled up past its native size.
    scale = min((CELL - 24) / fw, (CELL - 24) / fh, 1.0)
    if scale < 1.0:
        figure = figure.resize((max(1, round(fw * scale)), max(1, round(fh * scale))), Image.LANCZOS)
        fw, fh = figure.size

    canvas = Image.new("RGB", (CELL, CELL), WHITE)
    canvas.paste(figure, ((CELL - fw) // 2, CELL - fh - 12))
    return canvas


def main() -> None:
    sheet = Image.open(SOURCE).convert("RGB")

    sprites = []
    for name, col, row in POSES:
        cell = sheet.crop((col * CELL, row * CELL, col * CELL + CELL, row * CELL + CELL))
        sprites.append(frame(cell))
        print(f"  framed {name:<10} from source cell ({col}, {row})")

    rows = (len(sprites) + COLUMNS - 1) // COLUMNS
    packed = Image.new("RGB", (COLUMNS * CELL, rows * CELL), WHITE)
    for index, sprite in enumerate(sprites):
        packed.paste(sprite, ((index % COLUMNS) * CELL, (index // COLUMNS) * CELL))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    packed.save(OUT, "WEBP", quality=86, method=6)
    size_kb = os.path.getsize(OUT) / 1024
    print(f"\n  wrote {OUT}  {packed.size[0]}x{packed.size[1]}  {size_kb:.0f} KB")
    if size_kb > 120:
        print("  ! over budget — lower quality or drop CELL to 192 and rerun")

    contact = os.environ.get("MASCOT_CONTACT", "/tmp/mascot-contact.png")
    # On a dark plate, because that is the case where framing and stray border pixels show.
    check = Image.new("RGB", (packed.size[0], packed.size[1]), (24, 24, 27))
    for index in range(len(sprites)):
        x, y = (index % COLUMNS) * CELL, (index // COLUMNS) * CELL
        check.paste(sprites[index].resize((CELL - 16, CELL - 16), Image.LANCZOS), (x + 8, y + 8))
    check.save(contact)
    print(f"  wrote {contact} — look at this before shipping")


if __name__ == "__main__":
    main()
