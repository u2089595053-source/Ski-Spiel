# Etappe 6: drei weitere Strecken

Stand: alle vier Strecken sind fahrbar. Offen ist der Look der Slalomstangen, Emil entscheidet.

- Wengen, Dorfabfahrt: 1800 m, drei Sprünge. Zwei Ortsteile mit 13 engen Kurven (engster Radius 18 m) und nur 4 Toren. Viertel: Chalets, Ladengasse mit Torhaus, Dorfplatz mit Kirche, Markt, Altstadtgasse. Keine Autos.
- Adelboden, Riesenslalom: 1400 m, 30 Tore. Look D Wolkenmeer: oben Sonne, zwischen 470 und 610 m taucht die Piste in die Wolken, darunter Nebel und Schneefall (`THEME.below`).
- Schladming, Nachtslalom: 1100 m, 36 Stangen im Abstand von 28 bis 32 m (vorher 16,5 bis 20 m), seitlich rund 1,8-mal so weit versetzt.
- Stangen-Looks: A Lichtstab, B Weltcup, C Polarlicht-Segel (`entwuerfe/etappe-6-stangen.jpg`). Code in `addPoles`, Auswahl über `THEME.poles` (1 bis 3), 0 ist der bisherige Look. Nach der Entscheidung werden die übrigen entfernt.
- Zurückgelegt für später: Eissonne und Felszinnen (`entwuerfe/02-entwurf.js`, `entwuerfe/etappe-6-adelboden-2.jpg`).

Läden und Hotel sind erfunden, keine echten Marken. Alle Streckendaten stehen in `src/03-thema.js`. Die Wahl liegt in `ski.strecke`, ein Wechsel lädt die Seite neu.

Steuerung: Touch-Tasten durch Antippen zweier Tasten tauschbar (`ski.touch`), drei Größen (`ski.touchgroesse`), drei Stile (`ski.tasten`).

Musik: `src/58-musik.js` spielt eigene Dateien vom Gerät.
