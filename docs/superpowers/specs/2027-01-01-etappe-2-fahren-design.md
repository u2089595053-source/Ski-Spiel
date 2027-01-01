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
