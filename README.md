# Ski-Spiel

3D-Rennskispiel im Browser (Three.js 0.188.0). Stand: **Etappe 4, alle Grafikeffekte und Qualitätsstufen**.

- Spielen: `dist/index.html` (eine Datei, Three.js kommt vom CDN)
- Bauen: `node tools/build.mjs` fügt `src/` und `assets/` zusammen
- Steuerung: Pfeile oder A/D carven, Pfeil runter oder S Hocke, Leertaste Sprung, R Neustart, Esc Pause; auf Touch-Geräten Tasten im Bild
- Physiktests: `THREE_DIR=<three-Paket> node tools/test-physik.mjs`
- Bedienungstests: `node tools/test-bedienung.mjs <tastatur|touch|stile|leistung|rennen|hoch|grafik> <bildordner>`
- Verbindungstest für Live-Rennen: `verbindungstest/` (PeerJS 1.5.5), automatischer Test: `node tools/test-verbindung.cjs <ordner mit npm-paket peer> <bildordner>`
- Testbilder: `node tools/shot.mjs <ordner> <webgpu|webgl> <BxH> "<name:meter:drehung:neigung:zoom>"`
- WebGL 2 erzwingen: `#webgl` an die Adresse anhängen

Himmel: [rocky_ridge_puresky](https://polyhaven.com/a/rocky_ridge_puresky) von Poly Haven, CC0.
