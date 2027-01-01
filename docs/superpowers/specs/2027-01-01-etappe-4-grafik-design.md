# Etappe 4: Grafikeffekte und Qualitätsstufen

**Emil:** Bogen-Look „Abendglut“, Etappe 4 freigegeben.

**Neu:** Umgebungsverdeckung und Lichtstrahlen (ein gemeinsamer Durchgang in halber Auflösung, Strahlen laufen durch die Schattenkarte), Spiegelung auf Eis (gespiegelte Kamera über der Hangebene am Fahrer), Farbsäume erst ab etwa 110 km/h, Tempolinien, Farbstimmung als Streckenwert. Sichtbares Eis = rutschiges Eis der Physik.

**Stufen:** Niedrig / Mittel / Hoch / Automatisch. Jeder Effekt einzeln schaltbar, wird gespeichert. Abgeschaltete Bildeffekte werden aus dem Shader entfernt, kosten also nichts. Automatisch regelt zuerst die Auflösung, dann die Stufe, und zwar nur zwischen zwei Läufen (Ausnahme: dauerhaft unter 40 Bilder/s).

**Grenzen:** Mittel spiegelt Fahrer und Himmel, Hoch auch Tannen, Felsen, Tore. In der Klamm keine Spiegelung (die Felswand gehoert zum Gelaende und fehlt im Spiegelbild). Bildrate der neuen Effekte auf iPad/iPhone noch nicht gemessen.
