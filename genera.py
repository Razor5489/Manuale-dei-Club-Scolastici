from html import escape
from pathlib import Path

root = Path(__file__).parent
clubs = []
for raw_line in (root / "schede.txt").read_text().splitlines():
    row = raw_line.split("|")
    if row[0] == "#":
        _, key, title, room, quote, theory, practice, note = row
        club = dict(key=key, title=title, room=room, quote=quote, theory=theory, practice=practice, note=note, cards=[])
        clubs.append(club)
    elif row[0] == "@":
        _, key, title, kind = row
        card = dict(key=key, title=title, kind=kind, sections=[])
        club["cards"].append(card)
    elif row[0]:
        assert len(row) == 3, raw_line
        card["sections"].append(row)

def h(text):
    return escape(text, quote=True)

art_descriptions = {
    "duelli": "Incisione di due allievi che si esercitano con la bacchetta nella Sala d’Armi",
    "erbologia": "Incisione di una serra vittoriana con piante tentacolari e funghi",
    "pozioni": "Incisione di un banco da pozioni con calderone e fiale",
    "trasfigurazione": "Incisione di un calice, un corvo e un piccolo drago",
}

def art(key, cover=False):
    return f'<figure class="plate"><img src="assets/{key}.webp" width="660" height="440" alt="{art_descriptions[key]}" {"fetchpriority=\"high\"" if cover else "loading=\"lazy\""}></figure>'

def header(title, kicker, level=2):
    return f'<span class="kicker">{h(kicker)}</span><h{level} tabindex="-1">{h(title)}</h{level}><hr class="ink-rule">'

def block(title, body):
    return f'<div class="entry"><h3>{h(title)}</h3><p>{h(body)}</p></div>'

def spread(key, chapter, left, right, cover=False):
    return f'<section class="spread {chapter}" id="{key}" data-chapter="{chapter}"><div class="page{" cover" if cover else ""}">{left}</div><div class="page">{right}</div></section>'

toc = "".join(f'<li class="{c["key"]}"><a href="#{c["key"]}">{h(c["title"])}</a></li>' for c in clubs)
options = "".join(f'<option value="{c["key"]}">{h(c["title"])}</option>' for c in clubs)
home_left = f'<span class="kicker">Hogwarts · Nightfall · 1890</span><span class="seal" aria-hidden="true">❦</span><h1 tabindex="-1">Manuale dei<br>Club Scolastici</h1><p>Pratiche di sala, osservazioni di serra e studi di laboratorio.</p>{art("duelli", cover=True)}'
home_right = header("Indice generale", "Biblioteca di Hogwarts") + f'<ul class="toc">{toc}</ul>' + block("Come consultare il manuale", "Apri il capitolo del tuo club per trovare le schede di studio. Ciascuna comprende teoria, una prova da svolgere in gioco e una domanda da discutere con il responsabile.") + block("Uso delle schede", "Gli incanti e gli ingredienti sono descritti secondo l’ambientazione Nightfall. Le esercitazioni sono proposte didattiche da svolgere sotto la guida del responsabile del club.")
spreads = [spread("copertina", "copertina", home_left, home_right, cover=True)]
for c in clubs:
    key = c["key"]
    cards = c["cards"]
    listing = "".join(f'<li><a href="#{card["key"]}">{h(card["title"])}</a></li>' for card in cards)
    left = header(c["title"], c["room"]) + art(key) + f'<blockquote>{h(c["quote"])}</blockquote>' + block("Che cosa si studia", c["theory"])
    right = header("Studi e attività", c["title"]) + block("Che cosa si fa", c["practice"]) + f'<h3>Schede del club</h3><ul class="chapter-index">{listing}</ul><aside class="note"><h3>Quaderno del club</h3><p>{h(c["note"])}</p></aside>'
    spreads.append(spread(key, key, left, right))
    for card in cards:
        theory = "".join(block(title, body) for kind, title, body in card["sections"] if kind in {"E", "T"})
        exercise = "".join(block(title, body) for kind, title, body in card["sections"] if kind == "P")
        question = "".join(block(title, body) for kind, title, body in card["sections"] if kind == "Q")
        left = header(card["title"], card["kind"]) + theory
        right = header("Esercitazione", c["title"]) + exercise + f'<aside class="note">{question}</aside><a class="chapter-link" href="#{key}">Torna alle schede del club</a>'
        spreads.append(spread(card["key"], key, left, right))

html = f"""<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#231815">
<meta name="description" content="Manuale illustrato dei Club di Duelli, Erbologia, Pozioni e Trasfigurazione per Nightfall.">
<title>Manuale dei Club Scolastici · Nightfall</title>
<link rel="stylesheet" href="stile.css">
<script src="lettura.js" defer></script>
</head>
<body>
<header class="toolbar">
<a class="wordmark" href="#copertina">Manuale dei Club Scolastici</a>
<nav class="tools" aria-label="Indice e capitoli">
<a href="#copertina">Indice</a>
<label class="sr" for="capitolo">Vai al capitolo</label>
<select id="capitolo"><option value="copertina">Vai al capitolo</option>{options}</select>
</nav>
</header>
<main class="book" id="libro">
{"\n".join(spreads)}
</main>
<nav class="controls" aria-label="Sfoglia il manuale">
<button id="precedente" type="button">← Indietro</button>
<output id="posizione" aria-label="Apertura corrente" aria-live="polite"></output>
<button id="successiva" type="button">Avanti →</button>
</nav>
</body>
</html>
"""
(root / "index.html").write_text(html)
