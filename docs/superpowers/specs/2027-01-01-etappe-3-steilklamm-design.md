# Etappe 3: Strecke „Steilklamm“

**Emils Entscheidungen:** etwa 60 s Fahrzeit, +3 s je verpasstem Tor, Felsen und Tannen auf der Piste (nur auf dieser der vier Strecken), Name Steilklamm.

**Verlauf (m):** Start 15 · 5 Tore 38-222 · Schanzen 286 und 402 · 3 Tore 500-620 · Hindernisse 690-735 · Schanze 800 · Klamm 850-1020 (eng, Felswände, Schatten) · 4 Tore 1066-1282 · Hindernisse 1330-1372 · Schanze 1425 · Ziel 1500, danach Auslauf.

**Regeln:** Ein Tor sind zwei gleichfarbige Fahnen, man fährt dazwischen durch (rot/blau im Wechsel). Gewertet wird beim Überqueren der Torlinie, auch im Sprung oder Sturz. Zeit läuft ab „Los“, Zieldurchgang wird zwischen zwei Physiktakten interpoliert.

**Ablauf:** Countdown, Lauf, Ziel mit Ergebnis (Fahrzeit, Strafe, Gesamt, Bestzeit auf dem Gerät). R startet neu.

**Technik:** Rennlogik in `47-rennen.js` ohne Grafik testbar. Schattenkarte deckt ein Fenster von 720 m ab und wandert alle 300 m mit. Ferne Landschaft um 900 m verschoben.

**Nicht dabei:** Hauptmenü, Sound, Bestenliste (Etappe 5), Effekte und Qualitätsstufen (Etappe 4).

**Gemessen:** Testfahrer mit Hocke 53,4 s, ohne Hocke 57,3 s, Spitze 156 km/h, alle 12 Tore. Torabstand waechst mit dem Tempo (46 / 60 / 72 m), Torbreite bis 8 m. Bildrate auf iPad/iPhone noch offen, ebenso ob der Schattenwechsel dort ruckelt.
