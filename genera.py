"""Impagina il testo del manuale nel formato del lettore Codex Defensionis."""
from functools import lru_cache
from html import escape
import json
from pathlib import Path
import subprocess

from PIL import ImageFont

ROOT = Path(__file__).parent
PAPER = "#f2e6c6"
INK = "#43332b"
GOLD = "#d8bc82"
ACCENTS = {
    "duelli": "#743e34",
    "erbologia": "#40563c",
    "pozioni": "#6a512e",
    "trasfigurazione": "#51405b",
}
BRAND = "MANUALE DEI CLUB SCOLASTICI"


@lru_cache(maxsize=None)
def font(size, weight):
    pattern = "Times New Roman" + (":style=Bold" if weight == "bold" else "")
    path = subprocess.check_output(["fc-match", "-f", "%{file}", pattern], text=True)
    return ImageFont.truetype(path, size * 4)


def wrap(text, size, width, weight):
    measure = font(size, weight).getlength
    line = ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and measure(trial) > width * 4:
            yield line
            line = word
        else:
            line = trial
    if line:
        yield line


class Folio:
    def __init__(self, title, kind, slug="", accent=INK, art=""):
        self.data = {"title": title, "kind": kind, "slug": slug, "art": art, "text": title}
        self.accent = accent
        self.elements = []
        self.y = 147

    def text(self, x, y, value, size=17, *, weight="normal", color=INK, anchor="start"):
        self.elements.append(
            f'<text x="{x}" y="{y}" fill="{color}" font-family="Times New Roman, Times, serif" '
            f'font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{escape(value)}</text>'
        )

    def line(self, x1, x2, y, color="#ab9368"):
        self.elements.append(f'<path d="M{x1} {y}H{x2}" stroke="{color}" stroke-width=".75"/>')

    def art(self, y, x=65, width=465, height=222):
        self.elements.append(
            f'<image href="{self.data["art"]}" x="{x}" y="{y}" width="{width}" height="{height}" '
            'preserveAspectRatio="xMidYMid slice"/>'
        )
        self.elements.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" fill="none" stroke="#a18454"/>')

    def heading(self, eyebrow):
        self.text(65, 66, BRAND, 12, color=self.accent)
        self.line(65, 530, 80)
        self.text(65, 105, eyebrow.upper(), 11, color=self.accent)
        self.wrapped(self.data["title"], 34, 39, color=self.accent)
        self.y += 14

    def wrapped(self, value, size=16, leading=20, *, weight="normal", color=INK):
        for line in wrap(value, size, 463, weight):
            self.text(65, self.y, line, size, weight=weight, color=color)
            self.y += leading

    def section(self, title, body):
        self.data["text"] += f"\n{title}\n{body}"
        self.wrapped(title, 18, 22, weight="bold", color=self.accent)
        self.wrapped(body)
        self.y += 11

    def render(self, index):
        is_cover = self.data["kind"] == "cover"
        self.data["folio"] = "Copertina" if index == 0 else str(index + 1)
        if is_cover:
            background = (
                '<rect width="595" height="842" fill="#40251f"/>'
                '<rect x="22" y="22" width="551" height="798" rx="8" fill="#4a2d24" stroke="#c3a36a"/>'
                '<rect x="34" y="34" width="527" height="774" rx="6" fill="none" stroke="#96754d"/>'
            )
        else:
            background = (
                f'<rect width="595" height="842" fill="{PAPER}"/>'
                '<rect x="23" y="23" width="549" height="796" fill="none" stroke="#b3a073" stroke-width=".55"/>'
            )
            self.line(272, 323, 774)
            self.text(297.5, 800, self.data["folio"], 13, anchor="middle")
        assert self.y < 763, (self.data["title"], self.y)
        return (
            f'<template id="folio-{index}"><svg xmlns="http://www.w3.org/2000/svg" '
            f'viewBox="0 0 595 842" aria-hidden="true" focusable="false">{background}'
            f'{"".join(self.elements)}</svg></template>'
        )


def read_clubs():
    clubs = []
    for line in (ROOT / "schede.txt").read_text(encoding="utf-8").splitlines():
        if not line:
            continue
        tag, *fields = line.split("|")
        if tag == "#":
            key, title, room, quote, theory, practice, note = fields
            clubs.append(dict(key=key, title=title, room=room, quote=quote, theory=theory, practice=practice, note=note, cards=[]))
        elif tag == "@":
            key, title, kind = fields
            clubs[-1]["cards"].append(dict(key=key, title=title, kind=kind, sections=[]))
        else:
            title, body = fields
            clubs[-1]["cards"][-1]["sections"].append((tag, title, body))
    return clubs


clubs = read_clubs()
cover = Folio("Manuale dei Club Scolastici", "cover", "copertina", art="assets/duelli.webp")
cover.text(297.5, 128, "BIBLIOTECA DI HOGWARTS", 16, color=GOLD, anchor="middle")
cover.line(172, 423, 157, GOLD)
for word, y in (("Manuale dei", 234), ("Club Scolastici", 298)):
    cover.text(297.5, y, word, 54, color="#f0deb4", anchor="middle")
cover.art(355, 88, 419, 279)
cover.text(297.5, 699, "NIGHTFALL · MDCCCXC", 18, color=GOLD, anchor="middle")
cover.data["text"] += "\nBiblioteca di Hogwarts · Nightfall · 1890"

index = Folio("Indice del volume", "index", "indice")
index.heading("Biblioteca di Hogwarts")
preface = Folio("Come usare il manuale", "theory")
preface.heading("Prefazione")
preface.section(
    "Pratiche di club",
    "Apri il capitolo del tuo club per trovare le schede di studio. Ciascuna comprende teoria, una prova da svolgere in gioco e una domanda da discutere con il responsabile.",
)
preface.section(
    "Uso delle schede",
    "Gli incanti e gli ingredienti sono descritti secondo l’ambientazione Nightfall. Le esercitazioni sono proposte didattiche da svolgere sotto la guida del responsabile del club.",
)
pages = [cover, index, preface]
sections = [["Indice", 1]]
for club in clubs:
    key = club["key"]
    accent = ACCENTS[key]
    position = len(pages)
    sections.append([club["title"].removeprefix("Club di "), position])
    index.text(65, index.y, club["title"], 24, color=accent)
    index.text(530, index.y, str(position + 1), 18, color=accent, anchor="end")
    index.line(65, 530, index.y + 13)
    index.y += 64
    index.data["text"] += f"\n{club['title']} · {position + 1}"

    opening = Folio(club["title"], "divider", key, accent, f"assets/{key}.webp")
    opening.heading(club["room"])
    opening.art(opening.y)
    opening.y += 254
    opening.section("Che cosa si studia", club["theory"])
    opening.wrapped(club["quote"], 16, 21, color=accent)
    opening.data["text"] += "\n" + club["quote"]
    pages.append(opening)

    activities = Folio(f"Attività · {club['title'].removeprefix('Club di ')}", "theory", accent=accent)
    activities.heading(club["title"])
    activities.section("Che cosa si fa", club["practice"])
    activities.section("Quaderno del club", club["note"])
    activities.wrapped("Schede del club", 19, 25, weight="bold", color=accent)
    activities.y += 4
    for offset, card in enumerate(club["cards"]):
        number = position + 3 + offset * 2
        activities.text(65, activities.y, card["title"], 17)
        activities.text(530, activities.y, str(number), 15, anchor="end")
        activities.y += 22
        activities.data["text"] += f"\n{card['title']} · {number}"
    pages.append(activities)

    for card in club["cards"]:
        theory = Folio(card["title"], "theory", card["key"], accent)
        practice = Folio(f"Esercitazione · {card['title']}", "practice", accent=accent)
        theory.heading(card["kind"])
        practice.heading(club["title"])
        for tag, title, body in card["sections"]:
            (theory if tag in {"E", "T"} else practice).section(title, body)
        pages.extend([theory, practice])

closing = Folio("Fine del manuale", "endpaper")
closing.text(297.5, 395, "FINE DEL MANUALE", 27, anchor="middle")
closing.line(235, 360, 419)
closing.text(297.5, 453, "Biblioteca di Hogwarts", 18, anchor="middle")
back = Folio("Quarta di copertina", "cover")
back.text(297.5, 415, "HOGWARTS", 42, color=GOLD, anchor="middle")
back.line(215, 380, 445, GOLD)
pages.extend([closing, back])

templates = "\n".join(page.render(i) for i, page in enumerate(pages))
data = json.dumps({
    "pages": [page.data for page in pages],
    "sections": sections,
    "chapters": [{"title": label, "page": number + 1} for label, number in sections],
}, ensure_ascii=False).replace("<", "\\u003c")
fallback = "".join(
    f'<h2>{escape(page.data["title"])}</h2><p>{escape(page.data["text"]).replace(chr(10), "<br>")}</p>'
    for page in pages
)

html = f"""<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#251815">
<meta name="description" content="Libro sfogliabile dei Club di Duelli, Erbologia, Pozioni e Trasfigurazione per Nightfall.">
<title>Manuale dei Club Scolastici · Nightfall</title>
<link rel="stylesheet" href="stile.css?v=codex-1">
<script src="lettura.js?v=codex-1" defer></script>
</head>
<body>
{(ROOT / "cornice.html").read_text(encoding="utf-8")}
<script id="book-data" type="application/json">{data}</script>
{templates}
<noscript><style>body{{overflow:auto}}.shell{{display:none}}</style><main>{fallback}</main></noscript>
</body>
</html>
"""
(ROOT / "index.html").write_text(html, encoding="utf-8")
