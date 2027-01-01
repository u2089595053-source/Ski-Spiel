# Etappe 2: Physik, Kamera, Steuerung

**Ziel:** Selbst fahren auf iPad/iPhone und PC, flüssig.

**Physik** (fester Takt 120 Hz, `src/45-physik.js`, ohne Grafik testbar)
- Hangabtrieb, Gleitreibung, Luftwiderstand. Hocke: weniger Widerstand, trägere Lenkung.
- Carven dreht die Fahrtrichtung fast verlustfrei. Driften (Ski quer zur Fahrt) bremst und staubt. Sauber beendete Schwünge geben einen kleinen Schub.
- Hilfe für Einsteiger: Man kann sich nicht gegen den Berg drehen, aus dem Stand wird angeschoben.
- Abheben, wenn das Gelände schneller wegfällt, als man fällt. Zwei Schanzen. Sprungtaste, kurz vor der Kante stärker.
- Sturz bei Baum, Fels, harter oder schräger Landung; danach automatisch weiter. Fangnetze federn ab.

**Steuerung:** Pfeile/A/D, Pfeil runter/S, Leertaste, R, Esc. Touch: links/rechts, Hocke, Sprung. Frei belegbar erst in Etappe 5.

**Kamera:** folgt der Fahrtrichtung, FOV wächst mit Tempo, neigt sich in Kurven, federt bei Landungen. Drehbar in der Pause.

**Leistung:** Auslöser iPad 30 Bilder/s bei 0,75. Einstufiges Hochskalieren statt FSR, Baum-Detailstufen, Pose einmal je Bild, Leistungstest im Pausemenü.

**Nicht dabei:** Torwertung, Zeitnahme, Menü, Sound, Mehrspieler.

**Nach Emils Test angepasst**
- Tasten: ein Pfeil pro Daumen, drei Glasstile wählbar, beim Drücken weiß. Kleines Armkreisen im Sprung. Lange Carvschwünge werden etwas schneller.
- Kamera ruhiger: bleibt an der Piste ausgerichtet und schwingt begrenzt mit. Testfahrt ohne Sturz: Schwenk 44° -> 15°, Drehtempo 42 -> 12 Grad/s, Neigung 12° -> 3°. Werte in `CAM` (`src/60-start.js`).

**Verbindungstest** (`verbindungstest/`): GitHub Pages (Emils Wahl A), PeerJS mit Raumcode. Misst Verzögerung, Verluste und Weg. Offen: echter Vermittlungs- und Umweg-Server, verschiedene Netzwerke.

## Verbindungstest auf echten Geraeten
Beide im WLAN: 16 ms, 0 % Verlust, direkt. WLAN und Mobilfunk: 47 ms, 0 % Verlust, direkt. Umweg-Server von PeerJS erzwungen: keine Verbindung. Alternativen (Entscheidung in Etappe 7): Cloudflare Realtime TURN (1000 GB/Monat frei, Konto noetig), Open Relay von Metered (20 GB/Monat frei laut Projektseite, Konto noetig), oder ohne Umweg-Server.
