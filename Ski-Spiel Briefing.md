# Briefing: 3D-Rennskispiel (bitte vollständig lesen)

Wir bauen zusammen ein 3D-Rennskispiel. Die Planung ist erledigt und steht unten.

## Arbeitsregeln
- Antworte auf Deutsch.
- Bei Unklarheiten immer zuerst fragen. Ich entscheide.
- Überprüfe dich selbst. Behaupte nichts als fertig, was du nicht getestet hast. Sag offen, was du nicht testen kannst (z. B. Bildrate auf meinem Handy).
- Arbeite in Etappen. Nach jeder Etappe bekomme ich etwas Spielbares und du wartest auf mein Okay.
- Erkläre mir kurz, was ich selbst tun muss (GitHub, Hosting), Schritt für Schritt.
- Prüfe die aktuelle Three.js-Version und ihre Dokumentation, statt aus dem Gedächtnis zu programmieren.

## Ziel und Plattform
- Komplettes, sofort spielbares 3D-Rennskispiel als HTML-Datei mit Three.js über CDN (feste Version).
- Läuft im Browser auf PC und Handy und zusätzlich als Claude-Artefakt.
- Live-Multiplayer für **jeden mit einem Link** (eigenes Hosting).
- Perspektive: 3rd Person hinter dem Fahrer.
- Avatar: Skier, Stöcke, Skianzug, Skibrille, Mütze. Saubere Animationen (Carven, Hocke, Sprung, Landung, Sturz).

## Steuerung
- Standard: Pfeil links/rechts oder A/D = Carven, Pfeil runter oder S = Hocke, Leertaste = Sprung, R = Neustart, Esc = Pause.
- Tasten im Menü **frei belegbar**.
- Handy: Touch-Tasten für links, rechts, Hocke, Sprung.

## Physik (Fahrgefühl zwischen Arcade und Simulation)
- Einsteigerfreundlich, sauberes Carven wird belohnt.
- Scharfe Kurven bremsen leicht und erzeugen Schneespritzer.
- Geradeaus in der Hocke baut Tempo auf; in der Hocke lenkt man träger.
- Sprünge über Kuppen und Schanzen.

## Strecken (4, eigene Namen, steil wie Weltcuphänge)
Die Verteilung ist mein Vorschlagsstand; frag vor dem Bau kurz, ob sie so bleibt.

| Angelehnt an | Schwerpunkt | Stimmung |
|---|---|---|
| Kitzbühel | Abfahrt, Sprünge | Abendsonne |
| Wengen | lange Abfahrt mit Felsen und Tannen | klarer Wintertag |
| Adelboden | Riesenslalom | Schneefall, leichter Nebel |
| Schladming | Slalom | Nacht mit Flutlicht |

- Drei Streckenelemente: Slalomtore (rot/blau, falsch umfahren = Zeitstrafe), steile Abfahrten mit Schanzen, Hindernisse (Tannen, Felsen). Alles auch im Multiplayer.
- Dazu: Bäume, dezente Pistenmarkierung, Fangnetze.

## Menü, HUD, Sound
- Menü: Rennen starten, Live-Rennen, Fahrer-Editor (Anzugfarben), Bestzeiten, Einstellungen mit Tastenbelegung und Grafikqualität.
- HUD minimalistisch: Zeit, km/h, verpasste Tore. Start-Screen mit Countdown, Ziel-Screen mit Highscores.
- Sound rein synthetisch über Web Audio API (Fahrtwind, Knirschen beim Carven), keine Audiodateien.
- Highscores in localStorage, mit try/catch.

## Grafik (höchste Priorität)
Eine frühere gezeichnete Vorschau war mir **viel zu schlecht und unrealistisch**. Ziel ist ein möglichst realistischer Look. Die ursprüngliche Idee "Low Poly" ist damit überholt.

1. Procedural Noise für Texturen, besonders Schnee (Körnung, Verwehungen, Pistenrillen).
2. Skispuren: dynamische Spur-Textur, aus der Vertiefung und Normal Map entstehen. Eine Normal Map allein reicht nicht.
3. Roughness Maps: Eis glänzt, Jacken und Schnee glänzen nicht gleich.
4. Ambient Occlusion.
5. HDRI-Himmel für die Beleuchtung, je Strecke passend. Nur Dateien mit freier Lizenz (z. B. CC0), sonst prozeduraler Himmel als Environment Map.
6. Soft Shadows.
7. Planar Reflections auf Eisflächen.
8. Subsurface Scattering für den Schnee (als günstige Shader-Näherung) plus glitzernde Kristalle.
9. Partikel: Pulverschnee beim Fahren, Carven und Landen.
10. Volumetric Light (z. B. God Rays, Flutlichtkegel).
11. Motion Blur.
12. Color Grading je Strecke.
13. Chromatic Aberration, nur leicht und nur bei sehr hohem Tempo.

Außerdem: Speedlines, leichter FOV-Zoom bei Tempo, Kameraneigung in Kurven, Distanznebel, lange Schatten.

**Leistung:** Qualitätsstufen Niedrig / Mittel / Hoch mit automatischer Wahl. Jeder Effekt einzeln abschaltbar. Ziel: flüssig auf PC (60 fps) und spielbar auf dem Handy.

## Technische Punkte, die du früh klären sollst
- **Artefakt:** Dort sind externe Dateien und Verbindungen eingeschränkt. Prüfe, was geht (CDN, HDRI, Netzwerk). Plane eine Variante ohne externe Dateien und ohne Multiplayer bzw. mit der Artefakt-eigenen Raum-Funktion.
- **Öffentlicher Link:** z. B. GitHub Pages. Für Live-Rennen z. B. WebRTC mit PeerJS (Raumcode im Link). Nenne mir Grenzen (manche Netzwerke blockieren das) und Alternativen, bevor du dich festlegst. Keine Dienste mit Kosten ohne meine Zustimmung.
- Gleicher Spielcode für beide Varianten, Netzwerk-Teil austauschbar.

## Etappen
1. **Look-Prototyp:** ein Hangabschnitt mit Fahrer, Schnee, Himmel, Licht, Schatten. Ich muss den Look freigeben, bevor es weitergeht.
2. Physik, Kamera, Steuerung (PC und Touch).
3. Erste komplette Strecke mit Toren, Hindernissen, Netzen, Zeitnahme.
4. Alle Grafikeffekte und Qualitätsstufen.
5. Menü, Fahrer-Editor, Tastenbelegung, Sound, Highscores.
6. Die drei anderen Strecken.
7. Live-Multiplayer (Verbindungstest schon nach Etappe 2).
8. Endtest und Veröffentlichung.

Starte mit einer kurzen Zusammenfassung in deinen Worten, deinen offenen Fragen und dem Plan für Etappe 1.
