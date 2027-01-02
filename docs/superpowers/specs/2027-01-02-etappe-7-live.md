# Etappe 7: Live-Rennen

## Entschieden
- Bis zu 4 Fahrer, Durchfahren ohne Zusammenstoß, sehr nahe Mitfahrer werden leicht durchsichtig.
- Kein Weiterleitungsserver (TURN). Blockiert ein Netz die direkte Verbindung, erscheint eine Meldung. Nachrüsten geht in `makeNet` (`src/52-netz.js`).
- Keine Live-Rennen im Claude-Artefakt, der Knopf ist dort gesperrt.
- Im Ziel: gemeinsame Rangliste, Revanche, Andere Strecke (Revanche auf einer wählbaren Strecke).

## Ablauf
1. Gastgeber eröffnet den Raum und verschickt den Link (`#raum=CODE.strecke`) oder den Code.
2. Gäste geben ihren Namen ein und tippen auf „Bereit“. Der Gastgeber startet.
3. Countdown nach gemeinsamer Uhr. Name über dem Kopf, Platzierung rechts oben (verpasste Tore zählen mit).
4. Die Revanche startet, sobald alle sie antippen. Die andere Strecke wählt der Gastgeber: Alle laden neu, verbinden sich von selbst und sind gleich bereit.

## Aufbau
| Datei | Aufgabe |
|---|---|
| `src/52-netz.js` | Verbindung (austauschbar), Raumcode |
| `src/53-raum.js` | Regeln des Raums, Uhrenabgleich, Platzierung, Bewegungsdaten; ohne Grafik |
| `src/54-mitfahrer.js` | Mitfahrer zeichnen: Farben, Schatten, Name |
| `src/59-live.js` | Oberfläche und Ablauf |

Der Gastgeber bestimmt Liste, Start und Ergebnis und reicht Bewegungen weiter (20-mal pro Sekunde). Mitfahrer erscheinen je nach Netz rund 0,1 bis 0,2 s verzögert; die Zeiten misst jedes Gerät selbst.

## Grenzen
- Verlässt der Gastgeber den Raum, endet er für alle.
- Zeiten werden nur grob geprüft; gegen absichtliches Schummeln schützt das nicht.
- Der kostenlose PeerJS-Vermittler hat keine Verfügbarkeitszusage.
- Mitfahrer sehen technisch gegenseitig ihre Internetadresse; das steht beim Beitreten dabei.
- Automatisch getestet nur auf einem Rechner mit eigenem Vermittler. Echte Geräte, verschiedene Netze und die Bildrate mit 4 Fahrern muss man von Hand prüfen.
