import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { anteil, begrenzt, besserAls, ergebnis, fernere, fuenftel, haelfte, lies, platz, stufe, stufen, suche, tafel, verteilung } from "../docs/rechnen.js";

const tafeln = lies(JSON.parse(await readFile(new URL("../docs/daten/kohorte.json", import.meta.url), "utf8")));
const nah = (ist, soll, hoechstens) => assert.ok(Math.abs(ist - soll) <= hoechstens, `${ist} statt ${soll}`);

// Fiktive Tafel: Alle werden 80, in den zehn Jahren danach stirbt gleichmäßig die Hälfte, ab 100 bleiben 2 Jahre.
const l = Array.from({ length: 101 }, (_, x) => x <= 80 ? 1000 : x <= 90 ? 1000 - 50 * (x - 80) : 500 - 45 * (x - 90));
const fiktiv = { g: "w", v: 2, j: 1950, e0: 90, e100: 2, l };

test("rechnet Lebenserwartung und Anteile aus einer Tafel", () => {
  assert.equal(anteil(fiktiv, 50, 90), .5);
  assert.equal(anteil(fiktiv, 85, 90), 500 / 750);
  assert.equal(anteil(fiktiv, 85, 80), 1);
  assert.equal(haelfte(fiktiv, 50), 90);
  assert.equal(haelfte(fiktiv, 99), 99 + (95 - 47.5) / 45 > 100 ? null : 100);
  nah(fernere(fiktiv, 80), (750 * 10 + 275 * 10 + 50 * 2) / 1000, 1e-9);
});

// https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Sterbefaelle-Lebenserwartung/kohortensterbetafeln.html
test("trifft die veröffentlichten Beispiele des Statistischen Bundesamts", () => {
  const bei = (g, v, j) => Math.round(tafel(tafeln, g, v, j).e0 * 10) / 10;
  assert.deepEqual([bei("m", 1, 2026), bei("m", 3, 2026)], [81, 89.1]);
  assert.deepEqual([bei("w", 1, 2026), bei("w", 3, 2026)], [85.4, 92.5]);
  assert.deepEqual([bei("m", 2, 1926), bei("w", 2, 1926)], [61.6, 69.2]);
});

test("die eigene Rechnung ergibt bei der Geburt den amtlichen Wert", () => {
  for (const t of tafeln.values()) nah(t.l.slice(0, 100).reduce((s, a, x) => s + (a + t.l[x + 1]) / 2, t.l[100] * t.e100) / t.l[0], t.e0, .5);
});

test("persönliches Ergebnis ist in sich stimmig", () => {
  for (const g of ["m", "w"]) for (let j = 1926; j <= 2026; j++) {
    const e = ergebnis(tafeln, g, j, 2026);
    assert.equal(e.alter, 2026 - j);
    assert.ok(e.von <= e.erreicht && e.erreicht <= e.bis, `${g} ${j}`);
    assert.ok(e.erreicht >= e.geburt - 1e-9 && e.erreicht > e.alter);
  }
  nah(ergebnis(tafeln, "w", 1970, 2026).erreicht, 86.9, .05);
  assert.equal(ergebnis(tafeln, "w", 1926, 2027), null);
  assert.equal(ergebnis(tafeln, "w", 1900, 2000), null);
});

test("Hilfen für Vergleich und Karte", () => {
  assert.equal(platz([3, 1, 2], 2), 2);
  assert.equal(besserAls([1, 2, 3, 4], 3), .5);
  assert.deepEqual(stufen([5, 1, 4, 2, 3]), [2, 3, 4, 5]);
  assert.deepEqual([1, 2, 5].map(w => stufe(w, [2, 3, 4, 5])), [0, 1, 4]);
  assert.deepEqual(verteilung([70.1, 70.9, 72]), [{ ab: 70, anzahl: 2 }, { ab: 71, anzahl: 0 }, { ab: 72, anzahl: 1 }]);
  assert.deepEqual(fuenftel([5, 4, 3, 2, 1].map(i => ({ euro: i, w: i * 10 })), "w"), { arm: 10, reich: 50, n: 1 });
  assert.deepEqual([begrenzt(1940, 2026, 2026), begrenzt(1900, 2026, 2026), begrenzt(2040, 2026, 2026), begrenzt(1926, 2026, 2030)], [1940, 1926, 2026, 1930]);
});

test("findet Orte mit Postleitzahl, Umlaut und Kürzel", () => {
  const kreise = [{ id: "1", name: "Landkreis München", menschen: 350 }, { id: "2", name: "München", menschen: 1500 }, { id: "3", name: "St. Wendel", menschen: 90 }];
  const orte = { plz: { 80331: ["2"], 99999: ["9"] }, orte: { 1: ["Unterhaching", "Grünwald"], 2: ["München"] } };
  assert.deepEqual(suche("München", kreise, orte).map(t => t.id), ["2", "1"]);
  assert.deepEqual(suche("80331", kreise, orte), [{ id: "2", name: "München", ort: "80331" }]);
  assert.deepEqual(suche("gruenwald", kreise, orte), [{ id: "1", name: "Landkreis München", ort: "Grünwald" }]);
  assert.equal(suche("sankt wendel", kreise, orte)[0].id, "3");
  for (const t of ["803", "99999", "x", "Atlantis"]) assert.deepEqual(suche(t, kreise, orte), []);
});
