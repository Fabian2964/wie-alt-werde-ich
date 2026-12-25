# Datenprüfung (Stand 25.12.2026)

## Neueste Fassung

| Quelle | Neueste Fassung beim Herausgeber | Verwendet | Gesucht am |
|---|---|---|---|
| Destatis, Kohortensterbetafeln | 16.09.2026 | 16.09.2026 | 25.12.2026 |
| Destatis, Sterbetafeln | 2023/2025 | 2023/2025 | 25.12.2026 |
| Eurostat, Sterbefälle je Region | 2024 | 2022 bis 2024 | 25.12.2026 |
| INKAR, Haushaltseinkommen | 2022 | 2022 | 25.12.2026 |
| BKG, VG5000 | 31.12.2025 | 31.12.2025 | 25.12.2026 |

## Stichprobe gegen das Original

[Kohortensterbetafeln](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Sterbefaelle-Lebenserwartung/kohortensterbetafeln.html), Excel-Datei mit einem zweiten Programm gelesen: fernere Lebenserwartung plus erreichtes Alter.

| Angabe auf der Seite | Wert | Wert im Original, mit Link | Stimmt |
|---|---|---|---|
| Frauen 1970 | 86,87 | 56 + 30,868 (Blatt 12621-b10) | ja |
| Frauen 2000 | 87,73 | 26 + 61,735 (Blatt 12621-b10) | ja |
| Männer 1985 | 82,80 | 41 + 41,801 (Blatt 12621-b09) | ja |
| Männer 1955 | 85,45 | 71 + 14,446 (Blatt 12621-b09) | ja |
| Jungen 2026, Spanne | 81,0 bis 89,1 | 81,0 bis 89,1 (Artikel) | ja |
| Mädchen 2026, Spanne | 85,4 bis 92,5 | 85,4 bis 92,5 (Artikel) | ja |
| Männer und Frauen 1926 | 61,6 und 69,2 | 61,6 und 69,2 (Artikel) | ja |

Zusätzlich verglichen: alle 61.206 fernen Lebenserwartungen der Tafeln gegen die eigene Rechnung, größte Abweichung 0,0005 Jahre.

## Abgleich mit einer zweiten, unabhängigen Quelle

**Länder.** Eigene Rechnung aus Eurostat-Daten gegen die [amtliche Sterbetafel 2022/2024](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Sterbefaelle-Lebenserwartung/sterbetafel.html) des Statistischen Bundesamts. Deutschland: Männer 78,47 (Abweichung 0,00), Frauen 83,15 (−0,04). Alle 16 Länder liegen innerhalb von 0,15 Jahren, am weitesten Hamburg, Männer (+0,14). Ein Test wiederholt das bei jeder Aktualisierung.

**Europa.** Stichprobe gegen die von Eurostat selbst veröffentlichte Lebenserwartung (`demo_r_mlifexp`, Mittel 2022 bis 2024):

| Region | Männer eigene / Eurostat | Frauen eigene / Eurostat |
|---|---|---|
| Berlin | 78,41 / 78,4 | 83,29 / 83,3 |
| Hamburg | 78,55 / 78,5 | 83,10 / 83,1 |
| Wien | 78,56 / 78,5 | 83,06 / 83,1 |
| Madrid | 82,91 / 82,7 | 87,80 / 87,6 |
| Prag | 78,42 / 78,5 | 83,92 / 84,0 |

**Kreise.** Die Studie des [Max-Planck-Instituts für 2015 bis 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC7588608) nutzt andere Jahre und eine andere Methode. Sie nennt dieselben Extreme: Landkreis München und Starnberg oben, Bremerhaven und Salzlandkreis unten. Einzelne Kreiswerte aus denselben Jahren hat unseres Wissens niemand veröffentlicht.

## Nicht abschließend geprüft

- Der Altersverlauf unter 50 Jahren ist für Kreise eine Annahme. Der Einfluss auf das Ergebnis ist klein, das zeigt der Abgleich mit den Ländern.
- Viele Pflegeheime oder Umzüge im Alter können Kreiswerte verschieben. Die Seite weist auf Pflegeheime hin.
- Die Variante „mittel“ ist eine Annahme des Statistischen Bundesamts über die Zukunft. Die Seite zeigt deshalb die Spanne.
