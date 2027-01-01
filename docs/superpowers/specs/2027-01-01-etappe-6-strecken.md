# Etappe 6: drei weitere Strecken

Stand: Look-Vorschläge liegen vor, Emil entscheidet. Gebaut wird erst nach der Auswahl.

- Abfahrt durchs Dorf (Vorbild Wengen): lang, kurvig, eng, Häuser am Pistenrand, einzelne Felsen und Tannen daneben. Looks: A Steingasse, B Chaletdorf, C Grandhotels.
- Riesenslalom (Vorbild Adelboden): Schneefall, leichter Nebel. Looks: A Gletschertor, B Laternenwald, C Viadukt.
- Nachtslalom (Vorbild Schladming): Flutlicht. Looks: A Hexenkessel, B Polarlicht, C Lichttunnel.

Bilder: `entwuerfe/etappe-6-*.jpg`. Entwurfscode: `entwuerfe/02-entwurf.js`, nur in der Entwurfsfassung (`node tools/build.mjs <ziel.html>`, Auswahl über `window.skiLook`), nicht im Spiel.

Grundlage: `src/03-thema.js` hält Licht, Himmel, Dunst und Form je Strecke; `src/25-himmel.js` rechnet Himmel ohne Foto. Steilklamm behält seine Werte.

Musik: `src/58-musik.js`, zwei Sender, live erzeugt. Nur eigene Stücke und gemeinfreie Melodien.
