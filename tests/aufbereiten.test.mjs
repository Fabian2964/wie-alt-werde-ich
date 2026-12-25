import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { einkommen, karte, kreisname, neuesteDatei } from "../werkzeug/aufbereiten.mjs";
import { ALT, JUNG, lebenserwartung, liesJsonStat, regionen, zaehle, zusammen } from "../werkzeug/sterbetafel.mjs";

const lade = async datei => JSON.parse(await readFile(new URL(`../docs/daten/${datei}`, import.meta.url), "utf8"));
const nah = (ist, soll, hoechstens, was = "") => assert.ok(Math.abs(ist - soll) <= hoechstens, `${was} ${ist} statt ${soll}`);

// Fiktive Bevölkerung mit gleicher Sterblichkeit m in jedem Alter: Lebenserwartung ist dann 1 / m.
const M = .0125, qx = Array.from({ length: 101 }, () => 1 - Math.exp(-M));
const gleich = faktor => ({ jahreJung: JUNG.map(() => 1e5), toteJung: 1e6 * M * faktor, jahre: ALT.map(() => 1e5), tote: ALT.map(() => 1e5 * M * faktor) });

test("Sterbetafel ergibt bei gleichbleibender Sterblichkeit den Kehrwert", () => {
  const e = lebenserwartung(gleich(1), qx);
  nah(e.jahre, 80, .5);
  nah(lebenserwartung(gleich(2), qx).jahre, 40, .5);
  assert.ok(e.fehler > 0 && e.fehler < 1);
  const wenige = Object.fromEntries(Object.entries(gleich(1)).map(([k, v]) => [k, Array.isArray(v) ? v.map(n => n / 100) : v / 100]));
  nah(lebenserwartung(wenige, qx).fehler / e.fehler, 10, .1);
});

const stat = (geo, zeit, wert) => {
  const alter = ["TOTAL", ...JUNG, ...ALT], index = liste => ({ category: { index: Object.fromEntries(liste.map((x, i) => [x, i])), label: Object.fromEntries(liste.map(x => [x, `Name ${x}`])) } });
  const value = {};
  geo.forEach((g, i) => alter.forEach((a, k) => zeit.forEach((z, l) => { const w = wert(g, a, z); if (w !== null) value[(i * alter.length + k) * zeit.length + l] = w; })));
  return { id: ["sex", "age", "geo", "time"].toSpliced(1, 2, "geo", "age"), size: [1, geo.length, alter.length, zeit.length], dimension: { geo: index(geo), age: index(alter), time: index(zeit) }, value };
};

test("rechnet Regionen aus Antworten von Eurostat und lässt lückenhafte weg", () => {
  const geo = ["DE111", "DE112", "FRY10", "DE1"], zeit = ["2023", "2024"];
  const sterbefaelle = liesJsonStat(stat(geo, zeit, (g, a) => a === "TOTAL" ? 1e6 * M + ALT.length * 1e5 * M : JUNG.includes(a) ? null : 1e5 * M));
  const bevoelkerung = liesJsonStat(stat(geo, ["2023", "2024", "2025"], (g, a, z) => g === "DE112" && z === "2025" ? null : a === "TOTAL" ? 1.9e6 : 1e5));
  const daten = { sterbefaelle, bevoelkerung };
  assert.equal(zaehle(sterbefaelle, bevoelkerung, ["DE112"], [2023, 2024]), null);
  const r = regionen({ m: daten, w: daten }, { m: qx, w: qx }, [2023, 2024]);
  assert.deepEqual(r.map(x => [x.id, x.land, x.menschen]), [["DE111", "DE", 3.8e6]]);
  nah(r[0].m, 80, .5);
  const [de] = zusammen({ m: daten, w: daten }, { m: qx, w: qx }, [{ id: "08111", nuts: "DE111" }], [{ id: "de", name: "Deutschland" }], [2023, 2024]);
  assert.equal(de.m, r[0].m);
});

test("Schnittstelle mit unerwartetem Aufbau wird abgelehnt", () => {
  assert.throws(() => liesJsonStat({ id: ["geo"], size: [1], dimension: { geo: { category: { index: {} } } } }), /fehlt/);
});

test("Karte ohne Lücken, Namen und Einkommen", () => {
  const f = (ars, nuts, x) => ({ properties: { ars, nuts, gen: "Test", bez: "Landkreis" }, geometry: { type: "Polygon", coordinates: [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]]] } });
  const [a, b, masse] = karte({ features: [f("01002", "DEF02", 10), f("01001", "DEF01", 0)] }, 100);
  assert.equal(a.d, "M0 50l50 0 0 -50 -50 0 0 50z");
  assert.ok(b.d.startsWith("M50 50"));
  assert.deepEqual(masse, { id: "masse", breite: 100, hoehe: 50 });
  assert.equal(kreisname({ gen: "Main-Kinzig-Kreis", bez: "Landkreis" }), "Main-Kinzig-Kreis");
  assert.equal(kreisname({ gen: "München", bez: "Kreisfreie Stadt" }), "München");
  assert.throws(() => einkommen([{ Raumbezug: "BU", Wert: 2000 }], ["01001"]), /01001/);
  assert.match(neuesteDatei(`<a href="/a/x-9.xlsx?a=1&amp;b=2"><a href="/a/x-8.xlsx">`, /\/x-(\d+)\.xlsx/), /x-9\.xlsx\?a=1&b=2/);
});

/* Die veröffentlichten Daten */
test("Daten sind vollständig und passen zueinander", async () => {
  const [kohorte, laender, europa, grenzen, geld, orte] = await Promise.all(["kohorte.json", "laender.json", "europa.json", "karte.json", "einkommen.json", "orte.json"].map(lade));
  assert.equal(new Set(kohorte.map(t => t.g + t.v + t.j)).size, kohorte.length);
  assert.equal(laender.length, 17);
  const kreise = grenzen.filter(k => k.nuts), je = new Map(europa.map(r => [r.id, r])), ids = new Set(kreise.map(k => k.id));
  assert.equal(kreise.length, 400);
  assert.equal(new Set(kreise.map(k => k.name)).size, 400);
  assert.equal(new Set(europa.map(r => r.land)).size, 30);
  assert.equal(geld.length, 401);
  for (const k of kreise) assert.ok(je.has(k.nuts) && k.d.startsWith("M") && geld.some(g => g.id === k.id), k.name);
  for (const id of [...Object.values(orte.plz).flat(), ...Object.keys(orte.orte)]) assert.ok(ids.has(id), id);
});

// Eigene Rechnung gegen die amtlichen Sterbetafeln der Länder. Für 2022/2024 liegt die amtliche Fassung im Test, spätere Jahre stehen in laender.json.
test("Kreisrechnung trifft die amtliche Sterbetafel der Länder", async () => {
  const [vergleich, laender, quellen] = await Promise.all(["vergleich.json", "laender.json", "quellen.json"].map(lade));
  const stand = id => quellen.find(q => q.id === id).stand;
  const amtlich = stand("eurostat") === "2024" ? JSON.parse(await readFile(new URL("sterbetafel-2022-2024.json", import.meta.url), "utf8")) : laender;
  const spielraum = stand("eurostat") === "2024" || stand("eurostat") === stand("laender") ? .2 : .7;
  assert.equal(vergleich.length, 17);
  for (const v of vergleich) for (const g of ["m", "w"]) nah(v[g], amtlich.find(l => l.id === v.id)[g], spielraum, `${v.name} ${g}`);
});
