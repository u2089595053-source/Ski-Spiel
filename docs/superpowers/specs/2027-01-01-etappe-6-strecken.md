# Etappe 6: drei weitere Strecken

Stand: Wengen und Schladming sind fahrbar. Für Adelboden liegt eine zweite Runde Look-Vorschläge vor, Emil entscheidet.

- Wengen, Dorfabfahrt (Look A Steingasse, luxuriös): 1800 m, drei Sprünge, Steinhäuser mit Läden, geparkte Autos, Grandhotel als Torhaus.
- Schladming, Nachtslalom (Look B Polarlicht): 860 m, Kippstangen, Flutlicht, Polarlicht.
- Adelboden, Riesenslalom mit Schneefall und leichtem Nebel: D Wolkenmeer, E Eissonne, F Felszinnen (`entwuerfe/etappe-6-adelboden-2.jpg`). Die erste Runde wurde abgelehnt.

Läden, Hotel und Autos sind erfunden, keine echten Marken.

Alle Streckendaten stehen in `src/03-thema.js`. Die Wahl liegt in `ski.strecke`, ein Wechsel lädt die Seite neu. Entwürfe: `entwuerfe/02-entwurf.js`, nur in der Entwurfsfassung (`node tools/build.mjs <ziel.html>`, Auswahl über `window.skiLook`).

Steuerung: Touch-Tasten durch Antippen zweier Tasten tauschbar (`ski.touch`), drei Größen (`ski.touchgroesse`).

Musik: `src/58-musik.js` spielt eigene Dateien vom Gerät. Die erzeugten Sender aus der ersten Fassung sind entfernt.
