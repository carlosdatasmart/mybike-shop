"""MyBike – eigene Seiten für Suchmaschinen erzeugen (Tag 56, Bonus SEO).

Warum?  Der Shop ist EINE Datei (index.html) mit Ansichten über #-Adressen.
        Google wertet alles hinter "#" nicht als eigene Seite: Es sähe nur einen Titel
        und eine Beschreibung. Dieses Skript macht aus index.html je Produkt und für die
        FAQ eine eigene Datei mit eigenem Titel, eigener Beschreibung und strukturierten
        Daten (JSON-LD). Dazu schreibt es sitemap.xml und robots.txt.

Wie?    Jede erzeugte Seite ist eine Kopie von index.html. Nur drei Dinge ändern sich:
        1. der Block zwischen <!-- SEO-START --> und <!-- SEO-ENDE --> im <head>
        2. die eigene Ansicht ist sichtbar, die Startseite versteckt (für Crawler ohne JS)
        3. <body data-startansicht="…"> – shop.js zeigt dann ohne #-Adresse diese Ansicht

Aufruf (aus dem Ordner mybike-shop):   python tools/seo_seiten.py
Nach JEDER Änderung an index.html (Texte, Preise, FAQ-Liste) erneut ausführen.
Die erzeugten Dateien nie von Hand ändern.
"""

import datetime
import html
import json
import re
from pathlib import Path

BASIS = "https://carlosdatasmart.github.io/mybike-shop/"
ORDNER = Path(__file__).resolve().parent.parent / "website"
QUELLE = ORDNER / "index.html"

# Welche Ansichten bekommen eine eigene Seite?  (id der Ansicht -> Dateiname = id + ".html")
PRODUKTE = ["produkt-schaltwerk", "produkt-kurbel", "produkt-reifen", "produkt-sattel", "produkt-kassette"]
FAQ = "faq"


def text(fragment: str) -> str:
    """HTML-Schnipsel -> reiner Text (Tags weg, Entities aufgelöst, Leerraum zusammengefasst)."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def ansicht_html(seite: str, ansicht_id: str) -> str:
    """Den kompletten <main …id="ansicht_id"…> … </main>-Block herausschneiden."""
    m = re.search(rf'<main[^>]*\bid="{ansicht_id}"[^>]*>.*?</main>', seite, re.S)
    if not m:
        raise SystemExit(f"Ansicht #{ansicht_id} nicht in index.html gefunden")
    return m.group(0)


def eins(muster: str, block: str, name: str) -> str:
    m = re.search(muster, block, re.S)
    if not m:
        raise SystemExit(f"{name} nicht gefunden")
    return m.group(1)


def kopf_block(titel, beschreibung, adresse, bild, og_typ, daten) -> str:
    """Neuer Inhalt für den SEO-Block. Alle Texte werden für HTML maskiert."""
    e = lambda t: html.escape(t, quote=True)
    # "</" im JSON maskieren, damit kein Text den <script>-Block vorzeitig beenden kann
    json_ld = json.dumps(daten, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f"""<!-- SEO-START: erzeugt von tools/seo_seiten.py – nicht von Hand ändern -->
  <title>{e(titel)}</title>
  <meta name="description" content="{e(beschreibung)}">
  <link rel="canonical" href="{e(adresse)}">
  <meta property="og:type" content="{og_typ}">
  <meta property="og:site_name" content="MyBike">
  <meta property="og:locale" content="de_DE">
  <meta property="og:title" content="{e(titel)}">
  <meta property="og:description" content="{e(beschreibung)}">
  <meta property="og:url" content="{e(adresse)}">
  <meta property="og:image" content="{e(bild)}">
  <!-- Strukturierte Daten (JSON-LD): reine Daten für Suchmaschinen, kein JavaScript -->
  <script type="application/ld+json">
{json_ld}
  </script>
  <!-- SEO-ENDE -->"""


def seite_bauen(quelle, ansicht_id, kopf) -> str:
    s = quelle
    # 1. SEO-Block ersetzen
    s, n = re.subn(r"<!-- SEO-START.*?<!-- SEO-ENDE -->", lambda _: kopf, s, count=1, flags=re.S)
    assert n == 1, "SEO-Block fehlt in index.html"
    # 2. Startseite verstecken, eigene Ansicht zeigen
    s, n = re.subn(r'(<main class="ansicht" id="startseite")>', r"\1 hidden>", s, count=1)
    assert n == 1, "Startseite nicht gefunden"
    s, n = re.subn(rf'(<main[^>]*\bid="{ansicht_id}"[^>]*?) hidden>', r"\1>", s, count=1)
    assert n == 1, f"Ansicht {ansicht_id} nicht gefunden"
    # 3. shop.js sagen, welche Ansicht ohne #-Adresse gilt (und wie die Startseite heißt)
    start_titel = text(eins(r"<title>(.*?)</title>", quelle, "Titel"))
    s, n = re.subn(
        r"<body([^>]*)>",
        lambda m: f'<body{m.group(1)} data-startansicht="{ansicht_id}" data-starttitel="{html.escape(start_titel, quote=True)}">',
        s, count=1)
    assert n == 1
    return s.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Automatisch erzeugt aus index.html (tools/seo_seiten.py). Nicht von Hand ändern. -->", 1)


def main():
    quelle = QUELLE.read_text(encoding="utf-8")
    heute = datetime.date.today().isoformat()
    sitemap = [(BASIS, heute)]

    for pid in PRODUKTE:
        block = ansicht_html(quelle, pid)
        name = text(eins(r"<h1[^>]*>(.*?)</h1>", block, f"{pid}: Überschrift"))
        beschreibung = text(eins(r'<p class="beschreibung">(.*?)</p>', block, f"{pid}: Beschreibung"))
        kategorie = text(eins(r'<p class="kategorie">(.*?)</p>', block, f"{pid}: Kategorie"))
        marke = text(eins(r"<strong>Marke:</strong>(.*?)</li>", block, f"{pid}: Marke")) if "Marke:" in block else "MyBike"
        preis = text(eins(r'<p class="preis gross"[^>]*>(.*?)</p>', block, f"{pid}: Preis"))
        preis = preis.replace("€", "").replace(".", "").replace(",", ".").strip()   # "89,90 €" -> "89.90"
        bild = BASIS + eins(r'<img src="([^"]+)"', block, f"{pid}: Bild")
        adresse = BASIS + pid + ".html"
        daten = {
            "@context": "https://schema.org", "@type": "Product",
            "name": name, "description": beschreibung, "category": kategorie,
            "brand": {"@type": "Brand", "name": marke}, "image": bild, "url": adresse,
            "offers": {"@type": "Offer", "price": preis, "priceCurrency": "EUR",
                       "availability": "https://schema.org/InStock", "url": adresse},
        }
        titel = eins(r'data-titel="([^"]+)"', block, f"{pid}: data-titel")
        meta = f"{beschreibung} {kategorie} von {marke} für {preis.replace('.', ',')} € – MyBike (Demo-Shop)."
        kopf = kopf_block(html.unescape(titel), meta, adresse, bild, "product", daten)
        (ORDNER / f"{pid}.html").write_text(seite_bauen(quelle, pid, kopf), encoding="utf-8", newline="\n")
        sitemap.append((adresse, heute))
        print(f"✓ {pid}.html  –  {name}")

    # FAQ-Seite: Fragen und Antworten aus der HTML-Liste (Stand für Crawler, siehe CLAUDE.md)
    block = ansicht_html(quelle, FAQ)
    paare = [(text(f), text(a)) for f, a in re.findall(r"<summary>(.*?)</summary>\s*<p>(.*?)</p>", block, re.S)]
    adresse = BASIS + FAQ + ".html"
    daten = {
        "@context": "https://schema.org", "@type": "FAQPage",
        "mainEntity": [{"@type": "Question", "name": f,
                        "acceptedAnswer": {"@type": "Answer", "text": a}} for f, a in paare],
    }
    titel = html.unescape(eins(r'data-titel="([^"]+)"', block, "FAQ: data-titel"))
    meta = "Häufige Fragen an MyBike: Versand, Lieferzeit, Rückgabe, Glücksrad, Workshop und Aktionen – kurz beantwortet."
    kopf = kopf_block(titel, meta, adresse, BASIS + "bilder/schaltwerk-trail-x12.webp", "website", daten)
    (ORDNER / f"{FAQ}.html").write_text(seite_bauen(quelle, FAQ, kopf), encoding="utf-8", newline="\n")
    sitemap.append((adresse, heute))
    print(f"✓ {FAQ}.html  –  {len(paare)} Fragen")

    # sitemap.xml: Liste aller Seiten für Suchmaschinen
    zeilen = "".join(f"  <url><loc>{html.escape(u)}</loc><lastmod>{d}</lastmod></url>\n" for u, d in sitemap)
    (ORDNER / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + zeilen + "</urlset>\n",
        encoding="utf-8", newline="\n")

    # robots.txt: Verwaltung und Dashboard nicht durchsuchen, Sitemap nennen
    (ORDNER / "robots.txt").write_text(
        "# MyBike – Regeln für Suchmaschinen (erzeugt von tools/seo_seiten.py)\n"
        "User-agent: *\n"
        "Disallow: /mybike-shop/admin.html\n"
        "Disallow: /mybike-shop/dashboard.html\n"
        "Allow: /\n\n"
        f"Sitemap: {BASIS}sitemap.xml\n",
        encoding="utf-8", newline="\n")
    print(f"✓ sitemap.xml ({len(sitemap)} Seiten) und robots.txt")


if __name__ == "__main__":
    main()
