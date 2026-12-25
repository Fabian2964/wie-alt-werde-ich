# Wie alt werde ich?

Geburtsjahr und Geschlecht eingeben und sehen, wie alt der eigene Jahrgang im Schnitt wird, was sich für Eltern und Kinder ändert und wie lange die Menschen am Wohnort leben. Statische Seite in `docs/`, alle Eingaben bleiben im Browser.

Online: https://fabian2964.github.io/wie-alt-werde-ich/

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`. Die Seite zeigt sie an und warnt, wenn Hauptdaten zu alt sind. GitHub Actions lädt täglich neue Fassungen und veröffentlicht sie nur, wenn alle Prüfungen bestehen.

| Quelle | Art | Wofür |
|---|---|---|
| Destatis, Kohortensterbetafeln | Excel, unregelmäßig | persönliches Ergebnis, Familie (Jahrgänge 1926 bis 2026, drei Varianten) |
| Destatis, Sterbetafeln | Excel, jährlich im Juli | Altersverlauf unter 50 Jahren, Kontrolle der Länder |
| Eurostat, `demo_r_magec3` und `demo_r_pjangrp3` | API, jährlich | eigene Sterbetafeln für 400 Kreise und die Regionen Europas |
| INKAR (BBSR) | API, etwa jährlich | verfügbares Einkommen je Einwohner |
| BKG, VG5000 | WFS, jährlich | Kreisgrenzen und Zuordnung Kreis zu NUTS 3 |
| OpenStreetMap, Destatis | von Hand | Postleitzahlen und Gemeinden (`orte.json`) |

Eigenheiten:

- Das Statistische Bundesamt veröffentlicht keine Sterbetafeln für Kreise. `werkzeug/sterbetafel.mjs` rechnet sie aus den Sterbefällen von drei Jahren und der mittleren Bevölkerung nach Altersgruppen.
- Sterbefälle unter 50 Jahren liegen für deutsche Kreise nur als Summe vor. Der Altersverlauf stammt aus der deutschen Sterbetafel und wird so skaliert, dass die Summe stimmt.
- Hanau ist seit 2026 kreisfrei. Bis Eurostat und BKG umstellen, zählt die Stadt zum Main-Kinzig-Kreis. Ändern sich Kreise, bricht das Laden ab, und die alte Fassung bleibt stehen.
- `inkar.de` schickt ein Zwischenzertifikat nicht mit. `werkzeug/inkar-kette.pem` ergänzt es, die Prüfung der Verbindung bleibt an. Lokal: `NODE_EXTRA_CA_CERTS=werkzeug/inkar-kette.pem npm run daten`.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm start` | Vorschau unter http://localhost:8123 |
| `npm run daten` | neue Daten laden |
| `npm test` | Rechenkern und Datenprüfung testen |
| `npm run pruefen` | zeigt, was für den Entwurf noch fehlt |
| `npm run pruefen:veroeffentlichen` | zeigt, was vor der Veröffentlichung noch fehlt |
| `npm run test:e2e` | Bedienung und Barrierefreiheit, legt Bilder in `bilder/` ab |

## Grenzen

Die Werte sind Durchschnitte großer Gruppen, keine Vorhersage für einzelne Menschen. Lebensstil und Krankheiten gehen nicht ein. Kreiswerte sind Momentaufnahmen und mit dem persönlichen Wert nicht vergleichbar. Kleine Kreise schwanken stark, deshalb steht die Spanne dabei. Großbritannien fehlt.

## Später

Zeitvergleich je Kreis, weitere Merkmale neben dem Einkommen, Ergebnis als Bild teilen.

## Veröffentlichen

`freigabe` in `projekt.json` ist gesetzt (Fabian, 25.12.2026). Jede Änderung auf `main` geht nach bestandenen Prüfungen online. Verbesserungen deshalb als Pull Request vorlegen.
