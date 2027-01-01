# Etappe 1: Look-Prototyp

**Ziel:** Ein Hangabschnitt, an dem Emil den Look freigeben kann. Keine Steuerung (Etappe 2).

**Entscheidungen (Emil, 01.01.2027)**
- Weg A: Three.js `WebGPURenderer` mit WebGL-2-Rückfall. Weg B (klassischer WebGL-Renderer) verworfen, weil dort AO, God Rays und Motion Blur fehlen.
- Stimmung: Kitzbühel in der Abendsonne. Streckenverteilung wie im Briefing.
- iPad und iPhone haben Vorrang, PC läuft mit.
- Vorbild: fünf Bildschirmfotos (blaue Schneeschatten, warmes Streiflicht, verschneite Tannen, bewaldete Berge, Tempo-Streifen).

**Umfang**
- Hang mit Kuppe und Steilstück, Eisstellen, Pistenstruktur, Tannen, Felsen, Fangnetz, Bergkulisse.
- Schnee-Shader: Körnung, Glitzern, Streulicht-Näherung, vertiefte Skispuren aus dynamischer Textur.
- HDRI-Himmel (CC0), tiefe Sonne, weiche Schatten, Dunst, Farbabstimmung, Bloom, Motion Blur (vorgezogen).
- Fahrer mit Carving und Hocke auf Autopilot; immer mit Bommelmütze, drei Outfits umschaltbar (Blau, All Black, Rot).
- Kamera: Verfolger, per Finger drehbar, Zoom, Pause, Bildraten-Anzeige.

**Leistung:** Statische Schatten werden einmal berechnet, der Fahrerschatten separat. Auflösung passt sich der Bildrate an.

**Nicht dabei:** Steuerung, Zeitnahme, Sound, Spiegelungen, God Rays, Screen-Space-AO, Qualitätsstufen.

**Aufbau:** `src/*.js` wird von `tools/build.mjs` zu einer Datei `dist/index.html` zusammengefügt. Himmel liegt als Base64 in der Datei.

**Prüfung:** Screenshots über WebGPU und WebGL 2 (Software-Renderer), Hoch- und Querformat, keine Konsolenfehler. Echte Bildrate misst Emil auf iPad/iPhone.

**Rückmeldung nach dem ersten Test (iPad: 60 Bilder/s, WebGPU, Auflösung 0,80)**
- Look freigegeben, bis auf den Fahrer: runder, genauere Silhouette, auffälligere Kleidung. Mütze statt Helm.
- Umgesetzt: feineres Körpermodell, Finger, Kragen, Haare, Outfits; Kantenglättung trotz hellem Schnee, FSR-Hochskalierung, Auflösung steigt bei freier Leistung wieder.
- Später (Etappe 5): alle Kleidungsfarben im Fahrer-Editor einstellbar.
