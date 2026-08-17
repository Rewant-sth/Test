#!/usr/bin/env python3
"""Slice the Arena badge and winner sheets into the individual images the app uses.

Run by hand; the output is committed, so nobody needs Python unless they regenerate:

    python3 scripts/build-arena-art.py

Sources, both 1536x1024:
    quize-assets/badges.png         4x2 grid of the eight achievement badges
    quize-assets/winners models.png a podium scene, and a row of four winner figures

## Cutting these out is not the same problem as the mascot

The mascot sheet could not be cut to transparency at all — its white trainers were the same
value as its white background and connected to it, so any flood fill hollowed out the shoes.
That sheet ships on a white plate instead (see build-mascot-sprite.py).

These two sheets are different, and each in its own way.

*The badges* sit on a blurred rainbow gradient — there is no single background colour to key
out. What there is instead is *smoothness*: the background changes by a pixel or two per step,
while every badge is drawn with a hard saturated outline. So the fill compares each pixel to
the one it arrived from rather than to a fixed colour, flows freely through the gradient, and
stops dead at the outline. Then each badge is masked to a circle, which drops the name ribbon —
the app already renders the name as text, and a ribbon shrunk to 96px is unreadable anyway.

*The winners* sit on plain white, and their white shoes are safe here because they stand on
coloured podiums rather than touching the background, so the fill never reaches them.

Writes:
    public/mascot/badges/<code>.webp     eight circular badges, transparent
    public/mascot/winners/<slot>.webp    four figures plus the podium, transparent
    contact sheets on a mid grey (BADGE_CONTACT / WINNER_CONTACT) — look at these before shipping
"""
from __future__ import annotations

import os
from collections import deque

from PIL import Image, ImageDraw, ImageFilter

BADGES_SRC = "quize-assets/badges.png"
WINNERS_SRC = "quize-assets/winners models.png"
AVATARS_SRC = "quize-assets/avatar.png"
BADGES_OUT = "public/mascot/badges"
WINNERS_OUT = "public/mascot/winners"
AVATARS_OUT = "public/mascot/avatars"

# Row-major, matching the sheet. These codes are the ones in src/lib/achievements.ts.
BADGE_CODES = [
    "first_steps", "century", "week_streak", "sharpshooter",
    "giant_killer", "deck_cleared", "placed", "exam_ready",
]
BADGE_COLUMNS = 4
BADGE_ROWS = 2

# The four cards along the bottom of the winners sheet, left to right.
WINNER_SLOTS = ["first", "second", "third", "champ"]

# How far from a cell edge still counts as "the frame, not the figure".
MARGIN = 30

# The avatar picker: a 5x2 grid of ten head-and-shoulders portraits.
AVATAR_COLUMNS = 5
AVATAR_ROWS = 2

WHITE_RGB = (255, 255, 255)


def flood_background(image: Image.Image, tolerance: int) -> list[list[bool]]:
    """Mark background by flooding inward, following gradients rather than matching a colour.

    A neighbour joins the background when it is within `tolerance` of the pixel it was reached
    from. On a blurred gradient that is every step; at a drawn outline it is none of them.
    Comparing against a fixed seed colour instead would either stop partway across the gradient
    or, raised enough to cross it, leak straight through the artwork.
    """
    px = image.load()
    w, h = image.size
    background = [[False] * w for _ in range(h)]

    queue: deque[tuple[int, int, tuple[int, int, int]]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            queue.append((x, y, px[x, y][:3]))
    for y in range(h):
        for x in (0, w - 1):
            queue.append((x, y, px[x, y][:3]))

    while queue:
        x, y, came_from = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or background[y][x]:
            continue
        here = px[x, y][:3]
        if max(abs(a - b) for a, b in zip(here, came_from)) > tolerance:
            continue
        background[y][x] = True
        queue.extend(((x + 1, y, here), (x - 1, y, here), (x, y + 1, here), (x, y - 1, here)))

    return background


def flood_white(image: Image.Image, floor: int) -> list[list[bool]]:
    """Mark background by flooding inward through pixels lighter than `floor`.

    The winners sheet is on flat white, and the gradient-following fill is exactly wrong for
    it: silver and bronze are 200-235, white is 255, and the anti-aliased ramp between them
    steps by a few values at a time — small enough for a tolerance chase to walk down into the
    medal and hollow it out, which is what the first cut did to second and third place.

    An absolute floor cannot do that. Anything at or below it is artwork, whatever it neighbours.
    """
    px = image.load()
    w, h = image.size
    background = [[False] * w for _ in range(h)]

    queue: deque[tuple[int, int]] = deque()
    for x in range(w):
        queue.extend(((x, 0), (x, h - 1)))
    for y in range(h):
        queue.extend(((0, y), (w - 1, y)))

    while queue:
        x, y = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or background[y][x]:
            continue
        r, g, b = px[x, y][:3]
        if min(r, g, b) < floor:
            continue
        background[y][x] = True
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    return background


def drop_frames(background: list[list[bool]], w: int, h: int) -> None:
    """Fold the source's card outline into the background, in place.

    Each winner is drawn inside a thin rounded rectangle on the sheet. It survives the cut —
    it is grey, not white — and then shows up round every figure as a stray box. Cropping the
    cell tighter would clear it but also clip the ribbons, which reach almost to the frame.

    A frame is recognisable by shape rather than by colour. Note that it does not arrive as one
    rectangle: the rounded corners are lighter than the floor, so the cut leaves four separate
    hairlines, each 1-3px thick and hundreds long. Thinness is what identifies them — no part
    of the artwork is a hairline running a quarter of the way across the cell.
    """
    long_enough = max(w, h) * 0.25
    seen = [[False] * w for _ in range(h)]

    for sy in range(h):
        for sx in range(w):
            if background[sy][sx] or seen[sy][sx]:
                continue
            stack = [(sx, sy)]
            seen[sy][sx] = True
            pixels: list[tuple[int, int]] = []
            x0 = x1 = sx
            y0 = y1 = sy
            while stack:
                x, y = stack.pop()
                pixels.append((x, y))
                x0, x1 = min(x0, x), max(x1, x)
                y0, y1 = min(y0, y), max(y1, y)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and not background[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((nx, ny))

            thickness = min(x1 - x0, y1 - y0) + 1
            length = max(x1 - x0, y1 - y0) + 1
            # The frame's rounded corners break off as short arcs that the length test misses,
            # so a thin fragment sitting entirely in the cell's outer margin goes too. Nothing
            # in the artwork is both that thin and that far from the figure.
            in_margin = x0 > w - MARGIN or x1 < MARGIN or y0 > h - MARGIN or y1 < MARGIN
            if thickness <= 4 and (length > long_enough or in_margin):
                for x, y in pixels:
                    background[y][x] = True


def cut_out(cell: Image.Image, floor: int) -> Image.Image:
    """Return the cell as RGBA with the flat-white background transparent, edges feathered."""
    background = flood_white(cell.convert("RGB"), floor)
    w, h = cell.size
    drop_frames(background, w, h)

    mask = Image.new("L", (w, h), 255)
    mp = mask.load()
    for y in range(h):
        row = background[y]
        for x in range(w):
            if row[x]:
                mp[x, y] = 0

    # A hair of blur takes the jaggies off the cut without eating into the artwork.
    mask = mask.filter(ImageFilter.GaussianBlur(0.6))

    out = cell.convert("RGBA")
    out.putalpha(mask)
    return out


def largest_component_box(background: list[list[bool]], w: int, h: int) -> tuple[int, int, int, int]:
    """Bounding box of the biggest non-background blob — the badge itself, not its stray stars."""
    seen = [[False] * w for _ in range(h)]
    best = (0, 0, 0, w, h)

    for sy in range(h):
        for sx in range(w):
            if background[sy][sx] or seen[sy][sx]:
                continue
            stack = [(sx, sy)]
            seen[sy][sx] = True
            pixels = 0
            x0 = x1 = sx
            y0 = y1 = sy
            while stack:
                x, y = stack.pop()
                pixels += 1
                x0, x1 = min(x0, x), max(x1, x)
                y0, y1 = min(y0, y), max(y1, y)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and not background[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if pixels > best[0]:
                best = (pixels, x0, y0, x1 + 1, y1 + 1)

    return best[1:]


def build_badges() -> list[Image.Image]:
    sheet = Image.open(BADGES_SRC).convert("RGB")
    cw = sheet.width // BADGE_COLUMNS
    ch = sheet.height // BADGE_ROWS
    os.makedirs(BADGES_OUT, exist_ok=True)

    made = []
    for index, code in enumerate(BADGE_CODES):
        col, row = index % BADGE_COLUMNS, index // BADGE_COLUMNS
        cell = sheet.crop((col * cw, row * ch, col * cw + cw, row * ch + ch))

        background = flood_background(cell, tolerance=10)
        x0, y0, x1, y1 = largest_component_box(background, cw, ch)

        # The medallion is a circle with a name ribbon hanging off its bottom. The ribbon is
        # *wider* than the disc on several badges, so the blob's own width overstates the
        # diameter and a circle drawn at that size reaches back down into the ribbon — which
        # is how the first cut ended up reading "irst ste".
        #
        # The disc's real diameter is the widest single row in the upper part of the blob,
        # where the ribbon cannot reach. That row's midpoint is also the disc's centre line,
        # and the disc's top is the top of the blob, so the circle follows from both.
        upper = y0 + int((y1 - y0) * 0.55)
        diameter, cx = 0, (x0 + x1) // 2
        for y in range(y0, min(upper, ch)):
            row = background[y]
            xs = [x for x in range(x0, x1) if not row[x]]
            if xs and xs[-1] - xs[0] > diameter:
                diameter = xs[-1] - xs[0]
                cx = (xs[0] + xs[-1]) // 2

        # The ribbon is drawn *over* the bottom of the disc, not below it, so no circle that
        # keeps the whole disc can exclude the lettering. The cut therefore gives up the disc's
        # bottom eighth — where there is nothing but rim — and rides high enough to clear the
        # ribbon completely. Losing a sliver of border beats shipping eight badges that read
        # "irst ste" and "iant kill".
        cy = y0 + int(diameter * 0.44)
        diameter = int(diameter * 0.86)

        square = cell.crop((cx - diameter // 2, cy - diameter // 2, cx + diameter // 2, cy + diameter // 2))
        square = square.resize((320, 320), Image.LANCZOS).convert("RGBA")

        mask = Image.new("L", (320, 320), 0)
        # Inset by 2px so the circle lands just inside the badge's own outline rather than on it.
        ImageDraw.Draw(mask).ellipse((2, 2, 317, 317), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(0.8))
        square.putalpha(mask)

        square.save(f"{BADGES_OUT}/{code}.webp", "WEBP", quality=88, method=6)
        print(f"  badge {code:<13} {os.path.getsize(f'{BADGES_OUT}/{code}.webp') / 1024:.0f} KB")
        made.append(square)

    return made


def build_winners() -> list[Image.Image]:
    sheet = Image.open(WINNERS_SRC).convert("RGB")
    os.makedirs(WINNERS_OUT, exist_ok=True)

    # The four cards run along the bottom of the sheet; the podium scene occupies the top.
    row_top = int(sheet.height * 0.50)
    cw = sheet.width // 4

    made = []
    for index, slot in enumerate(WINNER_SLOTS):
        cell = sheet.crop((index * cw, row_top, index * cw + cw, sheet.height))
        cut = cut_out(cell, floor=244)
        cut = cut.crop(cut.getbbox() or (0, 0, cell.width, cell.height))
        cut.thumbnail((360, 360), Image.LANCZOS)
        cut.save(f"{WINNERS_OUT}/{slot}.webp", "WEBP", quality=88, method=6)
        print(f"  winner {slot:<8} {cut.size[0]}x{cut.size[1]}  {os.path.getsize(f'{WINNERS_OUT}/{slot}.webp') / 1024:.0f} KB")
        made.append(cut)

    podium = sheet.crop((0, 0, sheet.width, row_top))
    podium_cut = cut_out(podium, floor=244)
    podium_cut = podium_cut.crop(podium_cut.getbbox() or (0, 0, podium.width, podium.height))
    podium_cut.thumbnail((720, 480), Image.LANCZOS)
    podium_cut.save(f"{WINNERS_OUT}/podium.webp", "WEBP", quality=88, method=6)
    print(f"  winner podium   {podium_cut.size[0]}x{podium_cut.size[1]}  {os.path.getsize(f'{WINNERS_OUT}/podium.webp') / 1024:.0f} KB")
    made.append(podium_cut)

    return made


def build_avatars() -> list[Image.Image]:
    """Ten picker avatars, framed head-and-shoulders on a white plate.

    Unlike the winners these keep their white background rather than being cut out, and for the
    same reason the mascot does: several of them wear white — a shirt under a waistcoat, a plain
    tee — and the figures are cropped at the bottom of their cards, so the white of the clothing
    runs off the edge and joins the background. A fill from the edges walks straight up into the
    shirt and empties it. Since the app shows every avatar inside a circular plate anyway, the
    background is normalised to pure white instead, which also erases the card frame for free.

    The square is taken from the top of the figure with the figure's own width as its side, which
    lands on head and shoulders without anyone having to nominate a face position per avatar.
    """
    sheet = Image.open(AVATARS_SRC).convert("RGB")
    cw = sheet.width // AVATAR_COLUMNS
    ch = sheet.height // AVATAR_ROWS
    os.makedirs(AVATARS_OUT, exist_ok=True)

    made = []
    for index in range(AVATAR_COLUMNS * AVATAR_ROWS):
        col, row = index % AVATAR_COLUMNS, index // AVATAR_COLUMNS
        cell = sheet.crop((col * cw, row * ch, col * cw + cw, row * ch + ch))

        background = flood_white(cell, floor=244)
        drop_frames(background, cw, ch)
        x0, y0, x1, y1 = largest_component_box(background, cw, ch)

        flat = cell.copy()
        px = flat.load()
        for y in range(ch):
            marked = background[y]
            for x in range(cw):
                if marked[x]:
                    px[x, y] = WHITE_RGB

        # Headroom. Anchoring the square exactly on the figure's top pixel puts the highest
        # thing in the drawing flush against the edge, which crops the topi on one avatar and
        # the hair bow on another — and inside a circular plate a hat that touches the rim reads
        # as a mistake. A tenth of the width above the head is enough for every one of them.
        # Clamped to the cell in both directions: a square wider than the cell crops off its
        # edge, and PIL pads the overhang with black rather than refusing.
        side = min(int((x1 - x0) * 1.14), cw, ch)
        cx = (x0 + x1) // 2
        top = max(0, min(y0 - int(side * 0.07), ch - side))
        left = max(0, min(cx - side // 2, cw - side))
        square = flat.crop((left, top, left + side, top + side))
        square = square.resize((256, 256), Image.LANCZOS)

        name = f"avatar-{index + 1:02d}"
        square.save(f"{AVATARS_OUT}/{name}.webp", "WEBP", quality=88, method=6)
        print(f"  avatar {name}  {os.path.getsize(f'{AVATARS_OUT}/{name}.webp') / 1024:.0f} KB")
        made.append(square.convert("RGBA"))

    return made


def contact(images: list[Image.Image], path: str, columns: int, cell: int) -> None:
    """Everything on a mid grey, which is where a bad cut and a leftover halo both show."""
    rows = (len(images) + columns - 1) // columns
    sheet = Image.new("RGB", (columns * cell, rows * cell), (110, 110, 116))
    for index, image in enumerate(images):
        thumb = image.copy()
        thumb.thumbnail((cell - 16, cell - 16), Image.LANCZOS)
        x = (index % columns) * cell + (cell - thumb.size[0]) // 2
        y = (index // columns) * cell + (cell - thumb.size[1]) // 2
        sheet.paste(thumb, (x, y), thumb)
    sheet.save(path)
    print(f"  wrote {path} — look at this before shipping")


def main() -> None:
    print("badges:")
    badges = build_badges()
    contact(badges, os.environ.get("BADGE_CONTACT", "/tmp/badge-contact.png"), 4, 200)

    print("winners:")
    winners = build_winners()
    contact(winners, os.environ.get("WINNER_CONTACT", "/tmp/winner-contact.png"), 3, 260)

    print("avatars:")
    avatars = build_avatars()
    contact(avatars, os.environ.get("AVATAR_CONTACT", "/tmp/avatar-contact.png"), 5, 160)


if __name__ == "__main__":
    main()
