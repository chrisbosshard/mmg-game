# MMG Winter Ride · Schneekarton

Die Grafiken gehören zu drei Ansichten des Spiels. Die Rider-Auswahl zeigt das Feld mit 20 Porträts, das Charity-Menü kombiniert drei Auswahlkarten mit Namens- und Regionsfeld, und das HUD verwendet getrennte Plaketten für Score, Bestwert, Multiplikator und Pause. Die Zusammenstellung in `Vorschau.png` zeigt alle drei Ansichten mit den exportierten Grafiken.

## Dateien

| Ordner | Inhalt |
|---|---|
| `01-UI` | Separate, transparente SVGs für Titel- und Namensplaketten, Continue und Start Riding, Portrait-Rahmen und -Tablett, Charity-Karten und -Symbole, Textfeld, Regionenauswahl, Fussleiste, HUD, Pause, Szenenrahmen, Snowboard und Schneespray. |
| `02-Szenen/PNG-Illustrationen` | Drei neu illustrierte Hintergründe ohne UI oder Figuren. RGBA oder RGB, jeweils 1536 × 1024. |
| `02-Szenen` | Drei flächigere Vektorinterpretationen der Hintergründe im Format 1600 × 900. |
| `02-Szenen/SVG-Ebenen` | Himmel, Sonne, Wolken, Berge, Hügel, See, Dorf, Fichten, Felsen, Blätter, Schneefeld und Piste als eigene SVGs. |
| `03-Riders` | Felix mit Snowboard als transparentes PNG. Der Unterordner `Portraets` enthält alle 20 einzeln zugeschnittenen Originalporträts aus der Rider-Vorlage. |
| `assets.json` | Relativer Pfad, intrinsische Abmessungen und Einsatzbereich jeder Einzelgrafik. |

Alle SVGs sind eigenständig und enthalten Vektorformen. Die weichen Verläufe und gestaffelten Schatten der UI sind im jeweiligen SVG enthalten. Unter `*-active.svg` liegen die hervorgehobenen Zustände für Karten und Porträtrahmen.

### Zusammenbauen

- Portrait-Rahmen und Foto separat platzieren. Die Rahmenöffnung liegt in der 118 × 140 grossen Standardansicht bei x = 18 bis 99 und y = 23 bis 120. Das Foto darunter auf diese Öffnung zuschneiden und bei 81 × 97 mittig füllen. Für 20 Rider funktioniert die Anordnung in zwei Zeilen zu zehn.
- `charity-card.svg` und `charity-card-active.svg` mit einem der drei transparenten Symbole kombinieren. Das Regionsfeld kann dasselbe Bergsymbol mit den beiden Richtungspfeilen verwenden.
- Die Schaltflächen und HUD-Plaketten sind leer. Bezeichnungen und laufende Werte werden im Spiel über den Grafiken gesetzt. Continue und Start Riding nutzen dasselbe separate Pfeil-Symbol. Der Pause-Button und seine zwei Balken liegen getrennt vor.
- Bei den illustrierten PNGs bietet sich auf 16:9 eine mittig gefüllte Darstellung an. Die SVG-Hintergründe füllen 16:9 direkt. Die losen SVG-Ebenen haben jeweils einen eigenen Koordinatenraum, sodass Position und Parallaxengeschwindigkeit pro Ebene im Spiel gesetzt werden können.

## Typografie

Im generierten Bildentwurf war keine Schriftdatei zugewiesen. Für die Umsetzung passt **Rubik** aus Google Fonts sehr gut. Die Empfehlung orientiert sich an den kompakten, gerundeten Buchstaben und den gut lesbaren Ziffern des Entwurfs.

| Einsatz | Schnitt | Satz |
|---|---|---|
| Screen-Titel, Buttons, Rider-Name und Multiplikator | Rubik Black (900) | Versalien, leichte Laufweite von etwa 0,02 em |
| Charity-Namen, Feldlabels, Score und Bestwert | Rubik Bold (700) | Kurze Labels in Versalien, Ziffern mit ausreichend Platz |
| Namenseingabe und Regionsname | Rubik Medium (500) | Normale Gross- und Kleinschreibung |

In den Assets sind keine Schriftdateien eingebettet. Für die gerenderte Vorschau dient die auf dem System verfügbare Schrift als Annäherung.

[Rubik bei Google Fonts](https://fonts.google.com/specimen/Rubik)

### Farbtöne

| Farbe | Hex |
|---|---|
| Dunkelteal für Text | `#153B46` |
| Teal für Symbole | `#487F7C` |
| Warmer Karton | `#F9E8D1` |
| Schnee | `#FFF4E6` |
| Korallfarbener Startakzent | `#EF8C5E` |
| Pflaumenfarbene Fussleiste | `#543443` |
