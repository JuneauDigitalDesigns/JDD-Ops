"""Compose the Facebook cover from wordmark.png + typeset copy (not a redrawn logo)."""

from __future__ import annotations

import os
import tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))
FONT_SRC = os.path.join(os.environ["TEMP"], "jdd-logo", "PlusJakartaSans.ttf")

# 2× Meta's 851×315 — Facebook scales down; keeps the wordmark sharp.
W, H = 1702, 630
CREAM = (244, 236, 216)
INK = (20, 18, 12)
INK_SOFT = (58, 52, 40)
CORAL = (210, 84, 47)


def static_font(weight: float) -> str:
    font = TTFont(FONT_SRC)
    inst = instantiateVariableFont(font, {"wght": weight}, inplace=False)
    tmp = tempfile.NamedTemporaryFile(suffix=".ttf", delete=False)
    inst.save(tmp.name)
    return tmp.name


def load_font(weight: float, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(static_font(weight), size)


def text_width(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    return bbox[2] - bbox[0]


def draw_centered(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int],
    max_w: int,
) -> int:
    """Draw centered text; wrap to two lines when needed. Returns last baseline + height."""
    words = text.split()
    lines: list[str] = []
    line: list[str] = []
    for word in words:
        trial = " ".join(line + [word])
        if text_width(draw, trial, font) <= max_w or not line:
            line.append(word)
        else:
            lines.append(" ".join(line))
            line = [word]
    if line:
        lines.append(" ".join(line))

    bbox = draw.textbbox((0, 0), "Ag", font=font)
    line_h = bbox[3] - bbox[1]
    gap = int(line_h * 0.28)
    for i, ln in enumerate(lines):
        w = text_width(draw, ln, font)
        bbox = draw.textbbox((0, 0), ln, font=font)
        x = (W - w) // 2 - bbox[0]
        draw.text((x, y + i * (line_h + gap)), ln, font=font, fill=fill)
    return y + len(lines) * (line_h + gap) - gap + line_h


def main() -> None:
    wm_path = os.path.join(OUT, "wordmark.png")
    wm = Image.open(wm_path).convert("RGBA")

    canvas = Image.new("RGB", (W, H), CREAM)
    draw = ImageDraw.Draw(canvas)

    font_llc = load_font(650, 26)
    font_head = load_font(780, 38)
    font_sub = load_font(560, 28)

    llc = "Juneau Digital Designs LLC"
    headline = "Better Websites. Smarter Business. More Opportunities."
    support = (
        "Professional website hosting and smarter customer communication "
        "for growing businesses"
    )

    # Center column — inside mobile crop safe zone (~72% of width).
    safe_w = int(W * 0.72)
    y = 44
    draw_centered(draw, llc, y, font_llc, INK_SOFT, safe_w)

    # Accent tick under the legal line.
    tick_w = 56
    draw.rounded_rectangle(
        ((W - tick_w) // 2, y + 34, (W + tick_w) // 2, y + 37),
        radius=2,
        fill=CORAL,
    )

    max_wm_w = int(W * 0.58)
    scale = min(max_wm_w / wm.width, 1.0)
    wm_w, wm_h = int(wm.width * scale), int(wm.height * scale)
    wm_r = wm.resize((wm_w, wm_h), Image.Resampling.LANCZOS)
    y_wm = 108
    canvas.paste(wm_r, ((W - wm_w) // 2, y_wm), wm_r)

    y_text = y_wm + wm_h + 40
    y_text = draw_centered(draw, headline, y_text, font_head, INK, safe_w)
    draw_centered(draw, support, y_text + 22, font_sub, INK_SOFT, int(W * 0.68))

    for name, img in (("facebook-cover", canvas),):
        img.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        rgb = img.convert("RGB")
        rgb.save(os.path.join(OUT, f"{name}.jpg"), quality=92, subsampling=0)
        img.save(os.path.join(OUT, f"{name}.webp"), quality=92, method=6)

    # 1× copy for tools that expect exact Meta width.
    small = canvas.resize((851, 315), Image.Resampling.LANCZOS)
    small.save(os.path.join(OUT, "facebook-cover-851.png"), optimize=True)

    print("wrote facebook-cover.png", W, "x", H, "+ facebook-cover-851.png")


if __name__ == "__main__":
    main()