# Alps Carve

Öffentlich: https://u2089595053-source.github.io/Ski-Spiel/

3D-Rennskispiel im Browser (Three.js 0.188.0). Stand: **Etappe 8**. Fünf Strecken, Wahl im Hauptmenü: Steilklamm (Abfahrt), Streif (schnellste Abfahrt, Renntag mit Fans), Wengen (Dorfabfahrt), Adelboden (Riesenslalom ins Wolkenmeer), Schladming (Nachtslalom).

- Spielen: `dist/index.html` (eine Datei, Three.js kommt vom CDN)
- Bauen: `node tools/build.mjs` fügt `src/` und `assets/` zusammen
- Steuerung: Pfeile oder A/D carven, Pfeil runter oder S Hocke, Leertaste Sprung, R Neustart, Esc Pause (im Menü frei belegbar); auf Touch-Geräten Tasten im Bild
- Live-Rennen: bis zu 4 Fahrer über einen Link, Geräte verbinden sich direkt (PeerJS 1.5.5, kein Weiterleitungsserver); nur über die öffentliche Adresse, nicht im Claude-Artefakt
- Musik: eigene Lieder vom Gerät, gespeichert nur im Browser (IndexedDB), im Projekt liegen keine Tondateien
- Physiktests: `THREE_DIR=<three-Paket> node tools/test-physik.mjs [wengen|adelboden|schladming]`
- Bedienungstests: `node tools/test-bedienung.mjs <tastatur|touch|stile|leistung|rennen|hoch|grafik|grafik2|menue|menuehoch> <bildordner> [wengen|adelboden|schladming]`
- Tests für Bestenliste, Tastenbelegung, Auflösungsregler: `node tools/test-menue.mjs`; Ton messen: `node tools/test-ton.mjs`
- Live-Rennen, Regeln ohne Browser: `node tools/test-raum.mjs`; mit 2–4 Browserfenstern und eigenem Vermittler: `node tools/test-live.mjs <rennen|wechsel|fehler|vier> <ordner mit npm-paket peer> <bildordner> [strecke]`
- Früherer Verbindungstest: `verbindungstest/` (PeerJS 1.5.5), automatischer Test: `node tools/test-verbindung.cjs <ordner mit npm-paket peer> <bildordner>`
- Ladebildschirm übersetzt alles vorab: `THREE_DIR=<three-Paket> node tools/test-vorbereitung.mjs <webgl|webgpu> <strecke> [bildordner]`; Meldungen ohne Netz, bei altem Browser, bei entzogener Grafik: `node tools/test-notfall.mjs <bildordner>`
- Symbol und Vorschaubild für den Link neu erzeugen: `node tools/bilder.mjs`
- Testbilder: `node tools/shot.mjs <ordner> <webgpu|webgl> <BxH> "<name:meter:drehung:neigung:zoom>"`
- WebGL 2 erzwingen: `#webgl` an die Adresse anhängen

Himmel: [rocky_ridge_puresky](https://polyhaven.com/a/rocky_ridge_puresky) von Poly Haven, CC0.
