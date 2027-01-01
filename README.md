# Ski-Spiel

3D-Rennskispiel im Browser (Three.js 0.188.0). Stand: **Etappe 6**. Vier Strecken, Wahl im Hauptmenü: Steilklamm (Abfahrt), Wengen (Dorfabfahrt), Adelboden (Riesenslalom ins Wolkenmeer), Schladming (Nachtslalom). Offen: Look der Slalomstangen, Vorschläge in `entwuerfe/etappe-6-stangen.jpg`.

- Spielen: `dist/index.html` (eine Datei, Three.js kommt vom CDN)
- Bauen: `node tools/build.mjs` fügt `src/` und `assets/` zusammen
- Steuerung: Pfeile oder A/D carven, Pfeil runter oder S Hocke, Leertaste Sprung, R Neustart, Esc Pause (im Menü frei belegbar); auf Touch-Geräten Tasten im Bild
- Musik: eigene Lieder vom Gerät, gespeichert nur im Browser (IndexedDB), im Projekt liegen keine Tondateien
- Physiktests: `THREE_DIR=<three-Paket> node tools/test-physik.mjs [wengen|adelboden|schladming]`
- Bedienungstests: `node tools/test-bedienung.mjs <tastatur|touch|stile|leistung|rennen|hoch|grafik|grafik2|menue|menuehoch> <bildordner> [wengen|adelboden|schladming]`
- Tests für Bestenliste, Tastenbelegung, Auflösungsregler: `node tools/test-menue.mjs`; Ton messen: `node tools/test-ton.mjs`
- Verbindungstest für Live-Rennen: `verbindungstest/` (PeerJS 1.5.5), automatischer Test: `node tools/test-verbindung.cjs <ordner mit npm-paket peer> <bildordner>`
- Testbilder: `node tools/shot.mjs <ordner> <webgpu|webgl> <BxH> "<name:meter:drehung:neigung:zoom>"`
- WebGL 2 erzwingen: `#webgl` an die Adresse anhängen

Himmel: [rocky_ridge_puresky](https://polyhaven.com/a/rocky_ridge_puresky) von Poly Haven, CC0.
