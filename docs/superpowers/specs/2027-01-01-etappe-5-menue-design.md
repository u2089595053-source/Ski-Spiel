# Etappe 5: Menü, Fahrer-Editor, Tasten, Ton, Bestenliste

Grundlage: Briefing, Abschnitte „Steuerung“ und „Menü, HUD, Sound“. Freigegeben von Emil mit Etappe 4.

- **Hauptmenü** über dem 3D-Startbild: Rennen starten, Live-Rennen (gesperrt bis Etappe 7), Fahrer, Bestzeiten, Einstellungen (Lautstärke, Steuerung, Grafik, Leistungstest). Unterseiten liegen seitlich, im Hochformat unten; das Bild rückt per `setViewOffset` in den freien Teil.
- **Fahrer**: acht Farbbereiche, 16 Farben plus freie Farbwahl, drei fertige Outfits. `ski.fahrer`.
- **Tasten**: je Aktion zwei Plätze, belegte Tasten tauschen, keine Aktion kann ohne Taste bleiben. `ski.belegung`.
- **Ton**: nur Rauschen und Schwingungen (Web Audio). Fahrtwind, Gleiten, Knirschen, Eis, Tiefschnee, Landung, Sturz, Tore, Countdown, Ziel. `ski.ton`.
- **Bestenliste**: zehn beste Läufe mit Strafzeit. Neuer Schlüssel `ski.zeiten.steilklamm.2`, weil Startpunkt und Eis geändert wurden und alte Zeiten nicht vergleichbar sind.
- **Korrekturen an Etappe 4**: Eis außerhalb der Klamm rund 7 % statt 34 % der Piste (Bild und Physik gleich), Start 50 m statt 23 m und Bogen 38 m statt 10 m vor Tor 1. Auflösungsregler ignoriert einzelne Hänger und erholt sich wieder; der Leistungstest von Emils iPad zeigte 60 Bilder/s bei Auflösung 1,5, im Spiel war er auf 0,75 hängen geblieben.
