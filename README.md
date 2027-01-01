# Ski-Spiel

3D-Rennskispiel im Browser (Three.js 0.188.0). Stand: **Etappe 1, Look-Prototyp** (Fahrer fährt automatisch).

- Spielen: `dist/index.html` (eine Datei, Three.js kommt vom CDN)
- Bauen: `node tools/build.mjs` fügt `src/` und `assets/` zusammen
- Testbilder: `node tools/shot.mjs <ordner> <webgpu|webgl> <BxH> "<name:meter:drehung:neigung:zoom>"`
- WebGL 2 erzwingen: `#webgl` an die Adresse anhängen

Himmel: [rocky_ridge_puresky](https://polyhaven.com/a/rocky_ridge_puresky) von Poly Haven, CC0.
