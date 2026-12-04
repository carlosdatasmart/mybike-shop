"""Macht aus den Originalbildern fertige Shop-Bilder (Tag 46, Handout Abschnitt 5).

So benutzt du es:
  1. Lege deine KI-Bilder in den Ordner  bilder-original/
     und benenne sie wie das Ziel, z. B. schaltwerk-trail-x12.png
  2. Im Projektordner ausführen:   python tools/bilder_vorbereiten.py
  3. Ergebnis: website/bilder/<name>.webp  (4 : 3, 960 x 720 Pixel, höchstens 300 KB)

Benötigt: pip install pillow
"""
from pathlib import Path
from PIL import Image

PROJEKT = Path(__file__).resolve().parent.parent
QUELLE = PROJEKT / "bilder-original"
ZIEL = PROJEKT / "website" / "bilder"
BREITE, HOEHE = 960, 720          # 4 : 3, etwa doppelte Anzeigebreite
MAX_KB = 300

def zuschneiden_4_zu_3(bild):
    b, h = bild.size
    if b / h > 4 / 3:                      # zu breit: links und rechts abschneiden
        neu_b = round(h * 4 / 3)
        links = (b - neu_b) // 2
        return bild.crop((links, 0, links + neu_b, h))
    neu_h = round(b * 3 / 4)               # zu hoch: oben und unten abschneiden
    oben = (h - neu_h) // 2
    return bild.crop((0, oben, b, oben + neu_h))

def main():
    dateien = [p for p in QUELLE.glob("*") if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".avif"}]
    if not dateien:
        print(f"Keine Bilder in {QUELLE} gefunden.")
        return
    ZIEL.mkdir(parents=True, exist_ok=True)
    for quelle in dateien:
        bild = Image.open(quelle)
        # Herkunftsdaten von KI-Bildern nicht absichtlich entfernen (Handout 3.4)
        extra = {k: bild.info[k] for k in ("exif", "xmp") if bild.info.get(k)}
        bild = zuschneiden_4_zu_3(bild.convert("RGB")).resize((BREITE, HOEHE), Image.LANCZOS)
        ziel = ZIEL / (quelle.stem.lower().replace(" ", "-") + ".webp")
        for qualitaet in (82, 75, 68, 60, 50):
            bild.save(ziel, "WEBP", quality=qualitaet, method=6, **extra)
            if ziel.stat().st_size <= MAX_KB * 1024:
                break
        print(f"{quelle.name} -> {ziel.relative_to(PROJEKT)}  ({ziel.stat().st_size // 1024} KB)")
    print("Fertig. Jetzt im HTML width=\"960\" height=\"720\" eintragen und bildliste.md ergänzen.")

if __name__ == "__main__":
    main()
