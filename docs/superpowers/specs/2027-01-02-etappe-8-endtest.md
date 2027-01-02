# Etappe 8: Endtest und Veröffentlichung

## Behoben nach dem Test auf iPad und iPhone
- Verzögerter erster Start: Shader wurden erst beim ersten Startbild und für die Mitfahrer übersetzt (WebGPU, Wengen: rund 70 nach dem Ladebildschirm). Jetzt zeichnet `prepare()` in `src/60-start.js` alles einmal im Ladebildschirm und wartet auf die Grafikkarte. Danach: 0, auf allen vier Strecken gemessen.
- Der Raum meldet ein Gerät erst nach dieser Vorbereitung als anwesend.
- Kein Wechsel der Grafikstufe beim Live-Start; die Automatik wechselt im Menü.
- Das erste Bild nach dem Menü hatte noch den Bildausschnitt des Menüs.
- Die zuletzt erreichte Auflösung wird gemerkt (`ski.schaerfe`), statt nach jedem Laden niedrig zu beginnen.
- Hing ein Gerät genau im Startmoment, ging seine Rennuhr bis zu 0,5 s vor. Der Live-Test lässt jetzt absichtlich Geräte beim Start hängen.

## Neu
- Meldung mit Knopf „Neu laden“: kein Netz, Browser zu alt, Grafik vom Gerät entzogen.
- Symbol für den Home-Bildschirm und Vorschaubild beim Verschicken des Links.
