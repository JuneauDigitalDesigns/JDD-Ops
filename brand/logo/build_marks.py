"""Juneau Digital Designs — monogram and wordmark.

The letters are Plus Jakarta Sans (OFL), outlined into the SVGs.
The J is redrawn: the font's J sits flat on the baseline, so the mark
read as three letters on a line. This J keeps that stem and hook, then
drops the foot below the baseline.

Outputs, next to this file:
  monogram.svg            JDD, for avatars and favicons
  monogram-app.svg        the same mark on the cream squircle
  monogram-inverse.svg    cream letters on ink, coral J
  wordmark.svg            Juneau, with Digital / Designs beside it
  wordmark-stacked.svg    Juneau over Digital Designs
  preview.html            the set, at use sizes
"""

from __future__ import annotations

import os
import re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.varLib.instancer import instantiateVariableFont

TEMP = os.path.join(os.environ["TEMP"], "jdd-logo")
OUT = os.path.dirname(os.path.abspath(__file__))

CREAM = "#f4ecd8"
CORAL = "#d2542f"
INK = "#14120c"
TEAL = "#1f6f78"

# Meta page cover (851×315) and profile (square, 720 px export).
FB_COVER_W = 851
FB_COVER_H = 315
FB_PROFILE = 720

# Stem and hook taken from Plus Jakarta Sans ExtraBold's J, with the foot
# lowered. y is up, matching the font. The foot is the vertical cut at the
# left, same gesture as the typeface, sitting below the baseline.
J_PATH = (
    "M33 -118 "
    "V22 "
    "H78 "
    "Q123 12 150.5 52 "
    "Q178 92 178 200 "
    "V745 "
    "H333 "
    "V228 "
    "Q333 110 302 28 "
    "Q271 -48 213.5 -82 "
    "Q156 -118 78 -118 "
    "Z"
)
J_BOX = (33, -118, 333, 745)  # control points are the extrema (quadratics)


def load_font(filename: str, weight: float) -> TTFont:
    font = TTFont(os.path.join(TEMP, filename))
    return instantiateVariableFont(font, {"wght": weight}, inplace=False)


def glyph(font: TTFont, ch: str) -> dict:
    gs = font.getGlyphSet()
    name = font.getBestCmap()[ord(ch)]
    g = gs[name]
    pen = SVGPathPen(gs)
    g.draw(pen)
    bp = BoundsPen(gs)
    g.draw(bp)
    return {"d": pen.getCommands() or "", "w": g.width, "b": bp.bounds}


def custom_j() -> dict:
    return {"d": J_PATH, "w": 396, "b": J_BOX}


class Mark:
    def __init__(self) -> None:
        self.items: list[dict] = []

    def add(self, g: dict, pen_x: float, baseline: float, scale: float, fill: str) -> None:
        if not g["d"] or g["b"] is None:
            return
        x0, y0, x1, y1 = g["b"]
        self.items.append(
            {
                "d": g["d"],
                "fill": fill,
                "pen": pen_x,
                "base": baseline,
                "s": scale,
                "box": (
                    pen_x + x0 * scale,
                    baseline - y1 * scale,
                    pen_x + x1 * scale,
                    baseline - y0 * scale,
                ),
            }
        )

    def bbox(self) -> tuple[float, float, float, float]:
        return (
            min(it["box"][0] for it in self.items),
            min(it["box"][1] for it in self.items),
            max(it["box"][2] for it in self.items),
            max(it["box"][3] for it in self.items),
        )

    def svg(self, pad: float = 0) -> str:
        x0, y0, x1, y1 = self.bbox()
        x0 -= pad
        y0 -= pad
        x1 += pad
        y1 += pad
        body = self._body()
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.2f} {y0:.2f} {x1 - x0:.2f} {y1 - y0:.2f}" fill="none">'
            f"{body}</svg>"
        )

    def _body(self) -> str:
        parts = []
        for it in self.items:
            parts.append(
                f'<g transform="translate({it["pen"]:.2f} {it["base"]:.2f}) scale({it["s"]:.4f} {-it["s"]:.4f})">'
                f'<path d="{it["d"]}" fill="{it["fill"]}"/></g>'
            )
        return "".join(parts)

    def recolor(self, mapping: dict[str, str]) -> "Mark":
        out = Mark()
        out.items = [{**it, "fill": mapping.get(it["fill"], it["fill"])} for it in self.items]
        return out


def layout(font: TTFont, text: str, scale: float, tracking: float) -> list[tuple[dict, float]]:
    upm = font["head"].unitsPerEm
    out = []
    x = 0.0
    for ch in text:
        g = glyph(font, ch)
        out.append((g, x))
        x += (g["w"] + tracking * upm) * scale
    return out


def ink_span(placed: list[tuple[dict, float]], scale: float) -> tuple[float, float]:
    left = min(pen + g["b"][0] * scale for g, pen in placed if g["b"])
    right = max(pen + g["b"][2] * scale for g, pen in placed if g["b"])
    return left, right


def add_text(mark: Mark, placed: list[tuple[dict, float]], baseline: float, scale: float, fill: str, dx: float = 0.0) -> None:
    for g, pen in placed:
        mark.add(g, pen + dx, baseline, scale, fill)


def monogram(heavy: TTFont, j_fill: str = CORAL, d_fill: str = INK) -> Mark:
    upm = heavy["head"].unitsPerEm
    j, d = custom_j(), glyph(heavy, "D")
    m = Mark()
    pen_j = -j["b"][0]
    m.add(j, pen_j, 0.0, 1.0, j_fill)
    x = pen_j + j["b"][2] + 0.04 * upm
    pen_d = x - d["b"][0]
    m.add(d, pen_d, 0.0, 1.0, d_fill)
    x = pen_d + d["b"][2] + 0.02 * upm
    m.add(d, x - d["b"][0], 0.0, 1.0, d_fill)
    return m


def juneau(heavy: TTFont, j_fill: str, text_fill: str) -> tuple[Mark, float, float, float]:
    """Place Juneau. Returns the mark, cap height, ink left, ink right."""
    j = custom_j()
    m = Mark()
    pen_j = -j["b"][0]
    m.add(j, pen_j, 0.0, 1.0, j_fill)
    cap = j["b"][3]
    # "uneau" follows the stem, not the hook. Tight, but the letters don't touch.
    rest = layout(heavy, "uneau", 1.0, -0.02)
    left, _ = ink_span(rest, 1.0)
    # Match the wider gaps inside "uneau" (u–n, a–u). A stem against the u
    # needs more air than the font's default sidebearing gives the J.
    gap = 0.078 * heavy["head"].unitsPerEm
    dx = (pen_j + j["b"][2] + gap) - left
    add_text(m, rest, 0.0, 1.0, text_fill, dx)
    ink_left = pen_j + j["b"][0]
    ink_right = max(pen + dx + g["b"][2] for g, pen in rest)
    return m, cap, ink_left, ink_right


def wordmark(heavy: TTFont, mid: TTFont) -> Mark:
    """Juneau, with DIGITAL / DESIGNS set to the cap height on the right."""
    m, cap, _, right = juneau(heavy, CORAL, INK)
    # Two cap-lines fill the J. Gap between them is about half a caption cap.
    sc = 1.0 / 2.55
    gap = cap - 2 * cap * sc
    base1 = -cap + cap * sc  # top of DIGITAL meets the top of J
    base2 = 0.0              # DESIGNS sits on Juneau's baseline
    gutter = 0.40 * cap
    left = right + gutter

    # Same tracking on both lines. Stretching the shorter word to the longer
    # one's width makes DIGITAL look letterspaced and DESIGNS look tight.
    for text, base in (("DIGITAL", base1), ("DESIGNS", base2)):
        placed = layout(mid, text, sc, 0.085)
        l, _ = ink_span(placed, sc)
        add_text(m, placed, base, sc, INK, left - l)
    return m


def wordmark_stacked(heavy: TTFont, mid: TTFont) -> Mark:
    """Juneau over Digital Designs. The second line is the width of the name."""
    m, cap, left, right = juneau(heavy, CORAL, INK)
    target = right - left
    # Size the line so it matches that width at a comfortable tracking.
    # Search the scale, with tracking held at 0.04em.
    lo, hi = 0.22, 0.55
    for _ in range(22):
        sc = (lo + hi) / 2
        placed = layout(mid, "Digital Designs", sc, 0.035)
        l, r = ink_span(placed, sc)
        if r - l < target:
            lo = sc
        else:
            hi = sc
    sc = (lo + hi) / 2
    placed = layout(mid, "Digital Designs", sc, 0.035)
    l, _ = ink_span(placed, sc)
    # Clear the J's foot, then a little air.
    foot = -custom_j()["b"][1]  # positive depth below the baseline
    y_max = max(g["b"][3] for g, _ in placed if g["b"])
    base = foot + cap * 0.16 + y_max * sc
    add_text(m, placed, base, sc, INK, left - l)
    return m


def embed_mark(mark: Mark, cx: float, cy: float, scale: float) -> str:
    x0, y0, x1, y1 = mark.bbox()
    ox, oy = (x0 + x1) / 2, (y0 + y1) / 2
    return (
        f'<g transform="translate({cx:.2f} {cy:.2f}) scale({scale:.6f}) '
        f'translate({-ox:.2f} {-oy:.2f})">{mark._body()}</g>'
    )


def wordmark_padded(heavy: TTFont, mid: TTFont, pad_ratio: float = 0.22) -> str:
    """Same wordmark with margin in the viewBox — for decks, email headers, and placements."""
    wm = wordmark(heavy, mid)
    x0, y0, x1, y1 = wm.bbox()
    span = max(x1 - x0, y1 - y0)
    pad = span * pad_ratio
    vx, vy = x0 - pad, y0 - pad
    vw, vh = (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.2f} {vy:.2f} {vw:.2f} {vh:.2f}" fill="none">'
        f"{embed_mark(wm, cx, cy, 1.0)}"
        f"</svg>"
    )


def scale_to_fit(mark: Mark, max_w: float, max_h: float) -> float:
    x0, y0, x1, y1 = mark.bbox()
    w, h = x1 - x0, y1 - y0
    if w <= 0 or h <= 0:
        return 1.0
    return min(max_w / w, max_h / h)


def facebook_cover(heavy: TTFont, mid: TTFont) -> str:
    """Wide cover — wordmark sized to the short edge, nudged right for the profile tile."""
    wm = wordmark(heavy, mid)
    # Desktop profile photo overlaps the bottom-left; keep the mark out of that wedge.
    pad_top, pad_right, pad_bottom = 36, 44, 44
    pad_left = 200
    max_w = FB_COVER_W - pad_left - pad_right
    max_h = FB_COVER_H - pad_top - pad_bottom
    s = scale_to_fit(wm, max_w, max_h)
    cx = pad_left + max_w / 2
    cy = pad_top + max_h / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {FB_COVER_W} {FB_COVER_H}">'
        f'<rect width="{FB_COVER_W}" height="{FB_COVER_H}" fill="{CREAM}"/>'
        f'<rect x="{pad_left - 24}" y="{FB_COVER_H - 3}" width="{max_w + 48}" height="2" '
        f'fill="{INK}" opacity="0.08"/>'
        f"{embed_mark(wm, cx, cy, s)}"
        f"</svg>"
    )


def facebook_profile(heavy: TTFont) -> str:
    """Square profile — one studio panel: browser chrome flows into JDD with flanking site/tools."""
    mono = monogram(heavy, CORAL, CREAM)
    cx = FB_PROFILE / 2
    cy = FB_PROFILE / 2 + 42
    s = scale_to_fit(mono, 292, 158)

    x, y, w, h, r = 122, 142, 476, 436, 28
    header = 102
    body_top = y + header
    mid_x = FB_PROFILE / 2

    # Soft bracket strokes hugging the monogram (same panel, not a floater).
    brace_top = cy - 88 * s
    brace_bot = cy + 78 * s
    brace_l = mid_x - 178
    brace_r = mid_x + 178

    panel = (
        f'<g id="studio-panel">'
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" '
        f'fill="rgba(244,236,216,0.07)" stroke="{TEAL}" stroke-width="2.4" opacity="0.7"/>'
        f'<rect x="{x}" y="{y}" width="{w}" height="{header}" rx="{r}" fill="rgba(31,111,120,0.16)"/>'
        f'<rect x="{x}" y="{y + r}" width="{w}" height="{header - r}" fill="rgba(31,111,120,0.16)"/>'
        f'<line x1="{x}" y1="{body_top}" x2="{x + w}" y2="{body_top}" stroke="{CREAM}" stroke-width="1.2" opacity="0.14"/>'
        # Tab + chrome (warm, not a heavy empty frame).
        f'<rect x="{x + 18}" y="{y - 6}" width="96" height="34" rx="11" fill="{CORAL}"/>'
        f'<circle cx="{x + w - 54}" cy="{y + 30}" r="4.5" fill="{CREAM}" opacity="0.42"/>'
        f'<circle cx="{x + w - 34}" cy="{y + 30}" r="4.5" fill="{TEAL}" opacity="0.55"/>'
        f'<circle cx="{x + w - 14}" cy="{y + 30}" r="4.5" fill="{CORAL}" opacity="0.5"/>'
        f'<rect x="{x + 18}" y="{y + 52}" width="{w - 36}" height="32" rx="10" fill="{CREAM}" fill-opacity="0.1" '
        f'stroke="{CREAM}" stroke-width="1" stroke-opacity="0.22"/>'
        f'<line x1="{x + 34}" y1="{y + 68}" x2="{x + 188}" y2="{y + 68}" stroke="{TEAL}" stroke-width="2.2" opacity="0.4"/>'
        f'<circle cx="{x + 208}" cy="{y + 68}" r="3" fill="{TEAL}" opacity="0.35"/>'
        f'<line x1="{x + 222}" y1="{y + 68}" x2="{x + w - 36}" y2="{y + 68}" stroke="{CREAM}" stroke-width="1.5" opacity="0.18"/>'
        # Spine ties the chrome to the mark.
        f'<line x1="{mid_x}" y1="{body_top}" x2="{mid_x}" y2="{brace_top - 6}" stroke="{TEAL}" stroke-width="1.6" opacity="0.28"/>'
        f'<line x1="{brace_l + 8}" y1="{body_top + 8}" x2="{brace_l + 8}" y2="{brace_bot}" '
        f'stroke="{TEAL}" stroke-width="1.8" opacity="0.35"/>'
        f'<path d="M {brace_l + 8} {brace_top} Q {brace_l - 4} {cy} {brace_l + 8} {brace_bot}" '
        f'fill="none" stroke="{TEAL}" stroke-width="2.2" opacity="0.42"/>'
        f'<line x1="{brace_r - 8}" y1="{body_top + 8}" x2="{brace_r - 8}" y2="{brace_bot}" '
        f'stroke="{TEAL}" stroke-width="1.8" opacity="0.35"/>'
        f'<path d="M {brace_r - 8} {brace_top} Q {brace_r + 4} {cy} {brace_r - 8} {brace_bot}" '
        f'fill="none" stroke="{TEAL}" stroke-width="2.2" opacity="0.42"/>'
        f'<line x1="{brace_l + 26}" y1="{cy}" x2="{brace_r - 26}" y2="{cy}" stroke="{CREAM}" stroke-width="1" opacity="0.12"/>'
        # Left: in-panel page wireframe (websites).
        f'<rect x="{x + 22}" y="{body_top + 26}" width="96" height="58" rx="9" fill="rgba(31,111,120,0.08)" '
        f'stroke="{TEAL}" stroke-width="1.8" opacity="0.55"/>'
        f'<rect x="{x + 30}" y="{body_top + 34}" width="28" height="6" rx="2" fill="{CORAL}" opacity="0.55"/>'
        f'<line x1="{x + 30}" y1="{body_top + 52}" x2="{x + 102}" y2="{body_top + 52}" stroke="{CREAM}" stroke-width="2.2" opacity="0.35"/>'
        f'<line x1="{x + 30}" y1="{body_top + 64}" x2="{x + 88}" y2="{body_top + 64}" stroke="{CREAM}" stroke-width="2.2" opacity="0.28"/>'
        f'<line x1="{x + 30}" y1="{body_top + 76}" x2="{x + 96}" y2="{body_top + 76}" stroke="{CREAM}" stroke-width="2.2" opacity="0.22"/>'
        f'<line x1="{x + 118}" y1="{body_top + 54}" x2="{brace_l + 4}" y2="{body_top + 54}" stroke="{TEAL}" stroke-width="1.4" opacity="0.3"/>'
        f'<line x1="{x + 118}" y1="{cy + 4}" x2="{brace_l + 4}" y2="{cy + 4}" stroke="{TEAL}" stroke-width="1.4" opacity="0.3"/>'
        # Right: in-panel operator tiles (business tools).
        f'<rect x="{x + w - 118}" y="{body_top + 32}" width="96" height="92" rx="9" fill="rgba(31,111,120,0.08)" '
        f'stroke="{TEAL}" stroke-width="1.8" opacity="0.55"/>'
        f'<line x1="{x + w - 104}" y1="{body_top + 46}" x2="{x + w - 46}" y2="{body_top + 46}" stroke="{CREAM}" stroke-width="2" opacity="0.32"/>'
        f'<rect x="{x + w - 104}" y="{body_top + 58}" width="38" height="24" rx="5" fill="none" stroke="{CORAL}" stroke-width="2.2" opacity="0.75"/>'
        f'<rect x="{x + w - 58}" y="{body_top + 58}" width="38" height="24" rx="5" fill="none" stroke="{CORAL}" stroke-width="2.2" opacity="0.75"/>'
        f'<rect x="{x + w - 104}" y="{body_top + 88}" width="38" height="24" rx="5" fill="none" stroke="{CORAL}" stroke-width="2.2" opacity="0.55"/>'
        f'<rect x="{x + w - 58}" y="{body_top + 88}" width="38" height="24" rx="5" fill="none" stroke="{CORAL}" stroke-width="2.2" opacity="0.55"/>'
        f'<line x1="{x + w - 118}" y1="{body_top + 54}" x2="{brace_r - 4}" y2="{body_top + 54}" stroke="{TEAL}" stroke-width="1.4" opacity="0.3"/>'
        f'<line x1="{x + w - 118}" y1="{cy + 4}" x2="{brace_r - 4}" y2="{cy + 4}" stroke="{TEAL}" stroke-width="1.4" opacity="0.3"/>'
        f"</g>"
    )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {FB_PROFILE} {FB_PROFILE}">'
        f'<rect width="{FB_PROFILE}" height="{FB_PROFILE}" fill="{INK}"/>'
        f"{panel}{embed_mark(mono, cx, cy, s)}"
        f"</svg>"
    )


def round_path_d(d: str) -> str:
    """Shorten path data for BIMI's 32 KB cap without changing the silhouette."""

    def repl(m: re.Match[str]) -> str:
        v = float(m.group(0))
        r = round(v)
        if abs(v - r) < 0.08:
            return str(r)
        s = f"{round(v, 1)}".rstrip("0").rstrip(".")
        return s if s != "-0" else "0"

    return re.sub(r"-?\d*\.?\d+", repl, d)


def bimi_monogram(heavy: TTFont) -> str:
    """App monogram as SVG Tiny 1.2 PS for BIMI (square, solid cream, no scripts)."""
    body = app_icon(monogram(heavy))
    body = body.removeprefix('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">').removesuffix(
        "</svg>"
    )
    body = re.sub(r'scale\(1\.0+ -1\.0+\)', "scale(1 -1)", body)
    body = re.sub(r'scale\((\d+\.\d{5,})\)', lambda m: f"scale({round(float(m.group(1)), 3)})", body)
    body = re.sub(r'translate\((\d+\.\d+) (\d+\.\d+)\)', lambda m: f"translate({round(float(m.group(1)), 1)} {round(float(m.group(2)), 1)})", body)

    def simplify_path(match: re.Match[str]) -> str:
        return f'd="{round_path_d(match.group(1))}"'

    body = re.sub(r'd="([^"]+)"', simplify_path, body)
    body = body.replace('rx="113.7"', 'rx="114"')
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" '
        'viewBox="0 0 512 512">\n'
        "<title>Juneau Digital Designs LLC</title>\n"
        "<desc>JDD monogram for BIMI brand indicators in email.</desc>\n"
        f"{body}</svg>\n"
    )


def app_icon(mark: Mark) -> str:
    x0, y0, x1, y1 = mark.bbox()
    size = 512.0
    pad = size * 0.175
    avail = size - pad * 2
    s = min(avail / (x1 - x0), avail / (y1 - y0))
    tx = (size - (x1 - x0) * s) / 2 - x0 * s
    ty = (size - (y1 - y0) * s) / 2 - y0 * s
    r = size * 0.222
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
        f'<rect width="512" height="512" rx="{r:.1f}" fill="{CREAM}"/>'
        f'<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.5f})">{mark._body()}</g>'
        f"</svg>"
    )


def write(name: str, text: str) -> None:
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def preview(svgs: dict[str, str]) -> str:
    def frame(key: str, height: int) -> str:
        svg = svgs[key].replace("<svg ", f'<svg style="height:{height}px;width:auto" ', 1)
        return svg

    return f"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Juneau Digital Designs — marks</title>
<style>
  :root {{ color-scheme: light; }}
  body {{ margin: 0; background: {CREAM}; color: {INK};
    font: 15px/1.45 "Segoe UI", sans-serif; }}
  header {{ padding: 48px 56px 8px; max-width: 980px; }}
  h1 {{ font-size: 13px; font-weight: 650; letter-spacing: 0.14em; text-transform: uppercase; margin: 0; }}
  header p {{ margin: 12px 0 0; max-width: 38rem; color: #3a3428; }}
  section {{ padding: 28px 56px 8px; }}
  h2 {{ font-size: 12px; font-weight: 650; letter-spacing: 0.12em; text-transform: uppercase;
    color: #7a715a; margin: 0 0 14px; }}
  .sheet {{ background: {CREAM}; }}
  .row {{ display: flex; align-items: center; gap: 48px; flex-wrap: wrap; padding-bottom: 18px; }}
  .bar {{ display: flex; align-items: center; justify-content: space-between;
    border: 1px solid rgba(20,18,12,0.14); border-radius: 14px; padding: 14px 18px; max-width: 880px; }}
  .links {{ display: flex; gap: 22px; color: #7a715a; font-size: 13px; }}
  .stage {{ background: #e4d9c4; border-radius: 28px; padding: 22px; display: inline-flex; align-items: center; gap: 28px; }}
  .icons {{ display: flex; align-items: flex-end; gap: 18px; background: #e4d9c4; border-radius: 18px; padding: 16px 18px; }}
  .icons svg, .stage svg {{ display: block; }}
  .ink {{ background: {INK}; border-radius: 28px; padding: 36px 40px; display: inline-flex; }}
  footer {{ padding: 12px 56px 64px; color: #7a715a; font-size: 12px; letter-spacing: 0.04em; }}
</style>
<body>
<header>
  <h1>Juneau Digital Designs</h1>
  <p>The monogram is the icon. The wordmark is the name. Use the monogram for the avatar and the app icon, and the wordmark wherever the name is written. Coral is the J only.</p>
</header>

<section>
  <h2>Wordmark</h2>
  <div class="row">{frame("wordmark", 92)}</div>
</section>

<section>
  <h2>Wordmark, stacked</h2>
  <div class="row">{frame("stacked", 132)}</div>
</section>

<section>
  <h2>Monogram</h2>
  <div class="stage">
    {frame("monogram", 96)}
    {frame("app", 148)}
  </div>
</section>

<section>
  <h2>In a header</h2>
  <div class="bar">
    {frame("wordmark", 34)}
    <div class="links"><span>Work</span><span>Studio</span><span>Contact</span></div>
  </div>
</section>

<section>
  <h2>Small</h2>
  <div class="icons">
    {frame("app", 96)}
    {frame("app", 48)}
    {frame("app", 32)}
    {frame("app", 16)}
  </div>
</section>

<section>
  <h2>On ink</h2>
  <div class="ink">{frame("inverse", 84)}</div>
</section>

</body>
</html>
"""


def main() -> None:
    heavy = load_font("PlusJakartaSans.ttf", 800)
    mid = load_font("PlusJakartaSans.ttf", 650)
    mono = monogram(heavy)
    files = {
        "monogram.svg": mono.svg(),
        "monogram-app.svg": app_icon(mono),
        "monogram-bimi.svg": bimi_monogram(heavy),
        "monogram-inverse.svg": monogram(heavy, CORAL, CREAM).svg(),
        "wordmark.svg": wordmark(heavy, mid).svg(),
        "wordmark-padded.svg": wordmark_padded(heavy, mid),
        "wordmark-stacked.svg": wordmark_stacked(heavy, mid).svg(),
        "facebook-cover.svg": facebook_cover(heavy, mid),
        "facebook-profile.svg": facebook_profile(heavy),
    }
    for name, svg in files.items():
        write(name, svg)
    svgs = {
        "wordmark": files["wordmark.svg"],
        "stacked": files["wordmark-stacked.svg"],
        "monogram": files["monogram.svg"],
        "app": files["monogram-app.svg"],
        "inverse": files["monogram-inverse.svg"],
    }
    write("preview.html", preview(svgs))
    print("wrote", ", ".join(files), "preview.html")


if __name__ == "__main__":
    main()
