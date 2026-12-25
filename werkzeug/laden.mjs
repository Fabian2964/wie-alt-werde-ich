// Lädt alle automatischen Quellen nach docs/daten/. Läuft täglich in GitHub Actions.
// NODE_EXTRA_CA_CERTS=werkzeug/inkar-kette.pem ergänzt ein Zwischenzertifikat, das der INKAR-Server nicht mitschickt.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { einkommen, karte, kohorten, laender, neuesteDatei, sterbewahrscheinlichkeiten } from "./aufbereiten.mjs";
import { hole, speichere } from "./holen.mjs";
import { liesJsonStat, regionen, zusammen } from "./sterbetafel.mjs";
import { oeffne } from "./xlsx.mjs";

const ordner = fileURLToPath(new URL("../docs/daten/", import.meta.url));
const puffer = async url => Buffer.from(await (await hole(url)).arrayBuffer());
const json = async (url, optionen) => (await hole(url, optionen)).json();
async function sichere(daten) {
  const neu = await speichere(ordner, daten);
  console.log(`${daten.quelle}: Stand ${daten.stand}, ${daten.eintraege.length} Einträge, ${neu ? "aktualisiert" : "unverändert"}`);
}

// Destatis: beide Berichte stehen auf derselben Seite, der Dateiname wechselt mit jeder Ausgabe.
const seite = await (await hole("https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Sterbefaelle-Lebenserwartung/Publikationen/_publikationen-innen-statistischer-bericht.html")).text();
const MONATE = { Januar: 1, Februar: 2, März: 3, April: 4, Mai: 5, Juni: 6, Juli: 7, August: 8, September: 9, Oktober: 10, November: 11, Dezember: 12 };

const kohorte = oeffne(await puffer(neuesteDatei(seite, /\/statistischer-bericht-kohortensterbetafeln-(\d+)\.xlsx/)));
const titel = kohorte.blatt("Titel").flat().filter(Boolean).join(" ");
const erschienen = /Erschienen am\s+(\d\d?)\.\s?(\d\d?|[A-Zä]\w+)\.?\s?(\d{4})/.exec(titel);
if (!erschienen) throw new Error("Kohortentafeln: Erscheinungsdatum nicht gefunden");
await sichere({
  quelle: "kohorte", datei: "kohorte.json",
  stand: [erschienen[3], MONATE[erschienen[2]] ?? erschienen[2], erschienen[1]].map(t => String(t).padStart(2, "0")).join("-"),
  eintraege: [["m", 1, "07"], ["w", 1, "08"], ["m", 2, "09"], ["w", 2, "10"], ["m", 3, "11"], ["w", 3, "12"]]
    .flatMap(([g, v, blatt]) => kohorten(kohorte.blatt(`12621-b${blatt}`), g, v)),
});
kohorte.schliesse();

const periode = oeffne(await puffer(neuesteDatei(seite, /\/statistischer-bericht-sterbetafeln-(\d+)\.xlsx/)));
const land = laender(periode.blatt("12613-b13"), periode.blatt("12613-b14"));
await sichere({ quelle: "laender", datei: "laender.json", stand: land.zeitraum.slice(-4), eintraege: land.eintraege });
const qx = { m: sterbewahrscheinlichkeiten(periode.blatt("12613-b01"), "männlich"), w: sterbewahrscheinlichkeiten(periode.blatt("12613-b02"), "weiblich") };
periode.schliesse();

// Kreisgrenzen mit der europäischen Regionsnummer (NUTS) vom Bundesamt für Kartographie und Geodäsie
const GRENZEN = "https://sgx.geodatenzentrum.de/wfs_vg5000_1231?service=WFS&version=2.0.0&request=GetFeature&typeNames=vg5000_1231:vg5000_krs&outputFormat=application/json";
const grenzen = karte(await json(GRENZEN));
const kreise = grenzen.filter(k => k.nuts);

// Eurostat: Sterbefälle der letzten drei Jahre, Bevölkerung jeweils am 1. Januar davor und danach
const EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/";
const daten = {};
let jahre;
for (const [g, sex] of [["m", "M"], ["w", "F"]]) {
  const sterbefaelle = liesJsonStat(await json(`${EUROSTAT}demo_r_magec3?format=JSON&geoLevel=nuts3&sex=${sex}&lastTimePeriod=3`));
  jahre ??= sterbefaelle.jahre;
  const zeit = [...jahre, jahre.at(-1) + 1].map(j => `&time=${j}`).join("");
  daten[g] = { sterbefaelle, bevoelkerung: liesJsonStat(await json(`${EUROSTAT}demo_r_pjangrp3?format=JSON&geoLevel=nuts3&sex=${sex}${zeit}`)) };
}
const europa = regionen(daten, qx, jahre), jeNuts = new Map(europa.map(r => [r.id, r]));
const fehlend = kreise.filter(k => !jeNuts.has(k.nuts));
if (fehlend.length) throw new Error(`Eurostat: keine vollständigen Angaben für ${fehlend.map(k => k.name).join(", ")}`);
await sichere({ quelle: "eurostat", datei: "europa.json", stand: String(jahre.at(-1)), eintraege: europa });
// Vergleichswerte aus denselben Jahren wie die Kreise. Die amtliche Sterbetafel in laender.json ist oft schon ein Jahr weiter.
await sichere({ quelle: "eurostat", datei: "vergleich.json", stand: String(jahre.at(-1)), eintraege: zusammen(daten, qx, kreise, land.eintraege, jahre) });
await sichere({ quelle: "grenzen", datei: "karte.json", stand: "2025-12-31", eintraege: grenzen });

// Ergänzung: Fällt INKAR aus, bleibt die alte Fassung stehen, alles andere wird trotzdem aktualisiert.
try {
  const inkar = async (pfad, anfrage) => JSON.parse(await json(`https://www.inkar.de/${pfad}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(anfrage),
  }));
  const nummer = "244", name = "Durchschnittliches Haushaltseinkommen in € je Einwohner";
  const zeiten = (await inkar("Wizard/GetM%C3%B6glich", { IndicatorCollection: [{ Gruppe: nummer }], TimeCollection: "", SpaceCollection: [{ level: "KRE" }] }))["Möglich"];
  if (!zeiten?.length || zeiten.some(z => z.Indikator !== name)) throw new Error(`Aufbau geändert, erwartet „${name}“`);
  const time = zeiten.map(z => z.ZeitID).sort().at(-1);
  const { Daten: roh } = await inkar("Table/GetDataTable", {
    IndicatorCollection: [{ Gruppe: nummer }], SpaceCollection: [{ level: "KRE" }, { level: "BU" }], pageorder: "1",
    TimeCollection: ["KRE", "BU"].map(level => ({ group: nummer, indicator: nummer, level, time })),
  });
  await sichere({ quelle: "inkar", datei: "einkommen.json", stand: time, eintraege: einkommen(roh, kreise.map(k => k.id)) });
} catch (fehler) {
  await readFile(`${ordner}einkommen.json`);
  console.log(`::warning::INKAR nicht aktualisiert: ${fehler.message}`);
}
