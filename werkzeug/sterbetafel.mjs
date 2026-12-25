// Lebenserwartung für Kreise und Regionen aus Sterbefällen und Bevölkerung nach Altersgruppen (Eurostat).
import { rund } from "./aufbereiten.mjs";

const gruppen = (von, bis) => Array.from({ length: (bis - von) / 5 }, (_, i) => von + 5 * i ? `Y${von + 5 * i}-${von + 5 * i + 4}` : "Y_LT5");
export const JUNG = gruppen(0, 50), ALT = [...gruppen(50, 90), "Y_GE90"];

// Liest eine Antwort der Eurostat-Schnittstelle (JSON-stat): wert(region, altersgruppe, jahr), undefined bei fehlender Angabe.
export function liesJsonStat(d) {
  const stelle = ["geo", "age", "time"].map(name => {
    const i = d.id?.indexOf(name) ?? -1;
    if (i < 0) throw new Error(`Eurostat: Angabe ${name} fehlt`);
    return { index: d.dimension[name].category.index, schritt: d.size.slice(i + 1).reduce((a, b) => a * b, 1) };
  });
  if (d.id.some((name, i) => !["geo", "age", "time"].includes(name) && d.size[i] !== 1)) throw new Error("Eurostat: mehr Merkmale als erwartet");
  return {
    regionen: d.dimension.geo.category.label,
    jahre: Object.keys(d.dimension.time.category.index).map(Number).sort(),
    wert: (...wo) => d.value[stelle.reduce((summe, s, i) => summe + s.index[wo[i]] * s.schritt, 0)],
  };
}

// tote und jahre (gelebte Personenjahre) je Altersgruppe ab 50, toteJung für alle unter 50 zusammen.
// Unter 50 Jahren gibt es für deutsche Kreise nur die Summe. Dort gilt der Altersverlauf der deutschen Sterbetafel (qx),
// so angehoben oder gesenkt, dass die Summe stimmt.
export function lebenserwartung({ toteJung, jahreJung, tote, jahre }, qx) {
  const rate = i => qx.slice(5 * i, 5 * i + 5).reduce((s, q) => s - Math.log(1 - q), 0) / 5;
  const faktor = toteJung / jahreJung.reduce((s, p, i) => s + p * rate(i), 0);
  let l = 1, summe = 0;
  for (let x = 0; x < 50; x++) {
    const q = 1 - (1 - qx[x]) ** faktor;
    summe += l * (1 - q) + l * q * (x ? 0.5 : 0.1);
    l *= 1 - q;
  }
  const bis50 = summe, l50 = l;
  const stufen = tote.map((d, i) => {
    const m = d / jahre[i], offen = i === tote.length - 1;
    const q = offen ? 1 : 5 * m / (1 + 2.5 * m), gelebt = offen ? l / m : 5 * l * (1 - q) + 2.5 * l * q;
    const stufe = { d, q, l, gelebt };
    summe += gelebt;
    l *= 1 - q;
    return stufe;
  });
  // Zufallsschwankung nach Chiang: Bei wenigen Sterbefällen schwankt das Ergebnis stärker.
  let rest = summe - bis50, varianz = (-Math.log(l50) * (rest + 25 * l50)) ** 2 / Math.max(toteJung, 1);
  for (const s of stufen) {
    rest -= s.gelebt;
    if (s.q === 1) varianz += s.gelebt ** 2 / s.d;
    else if (s.d) varianz += s.l ** 2 * (2.5 + rest / (s.l * (1 - s.q))) ** 2 * s.q ** 2 * (1 - s.q) / s.d;
  }
  return { jahre: summe, fehler: Math.sqrt(varianz) };
}

// Zählt mehrere Regionen und Jahre zusammen. null, wenn eine Angabe fehlt.
export function zaehle(sterbefaelle, bevoelkerung, regionen, jahre) {
  const summe = (gruppe, f) => regionen.reduce((s, r) => s + jahre.reduce((t, j) => t + f(r, gruppe, j), 0), 0);
  const tot = (r, g, j) => sterbefaelle.wert(r, g, j) ?? NaN;
  const leben = (r, g, j) => (bevoelkerung.wert(r, g, j) + bevoelkerung.wert(r, g, j + 1)) / 2;
  const tote = ALT.map(g => summe(g, tot));
  const z = {
    tote, toteJung: summe("TOTAL", tot) - tote.reduce((a, b) => a + b, 0),
    jahre: ALT.map(g => summe(g, leben)), jahreJung: JUNG.map(g => summe(g, leben)),
  };
  return [...z.tote, z.toteJung].every(n => n >= 0) && [...z.jahre, ...z.jahreJung].every(n => n > 0) && z.tote.at(-1) > 0 ? z : null;
}

export const LAND = { AL: "Albanien", AT: "Österreich", BE: "Belgien", BG: "Bulgarien", CH: "Schweiz", CY: "Zypern", CZ: "Tschechien", DE: "Deutschland", DK: "Dänemark", EE: "Estland", EL: "Griechenland", ES: "Spanien", FI: "Finnland", FR: "Frankreich", HR: "Kroatien", HU: "Ungarn", IE: "Irland", IS: "Island", IT: "Italien", LI: "Liechtenstein", LT: "Litauen", LU: "Luxemburg", LV: "Lettland", ME: "Montenegro", MK: "Nordmazedonien", MT: "Malta", NL: "Niederlande", NO: "Norwegen", PL: "Polen", PT: "Portugal", RO: "Rumänien", RS: "Serbien", SE: "Schweden", SI: "Slowenien", SK: "Slowakei" };
const UEBERSEE = /^FRY|^ES7|^PT[23]0|^NO0B/; // Übersee, Kanaren, Azoren, Madeira, Spitzbergen

// Lebenserwartung und Schwankungsbreite (95 Prozent) für ein Gebiet aus einer oder mehreren Regionen. null bei Lücken.
function gebiet(daten, qx, ids, jahre) {
  const eintrag = {};
  for (const g of ["m", "w"]) {
    const z = zaehle(daten[g].sterbefaelle, daten[g].bevoelkerung, ids, jahre);
    if (!z) return null;
    const { jahre: e, fehler } = lebenserwartung(z, qx[g]);
    if (!(e > 60 && e < 95)) throw new Error(`${ids[0]} ${g}: Lebenserwartung ${e} unplausibel`);
    eintrag[g] = rund(e, 2);
    eintrag[`f${g}`] = rund(1.96 * fehler, 2);
  }
  // Einwohner am jüngsten Stichtag, für die Reihenfolge in der Suche
  eintrag.menschen = ids.reduce((s, id) => s + daten.m.bevoelkerung.wert(id, "TOTAL", jahre.at(-1) + 1) + daten.w.bevoelkerung.wert(id, "TOTAL", jahre.at(-1) + 1), 0);
  return eintrag;
}

// Deutschland und die Länder im selben Zeitraum wie die Kreise. kreise: [{ id: "01001", nuts: "DEF01" }], laender: [{ id, name }]
export const zusammen = (daten, qx, kreise, laender, jahre) => laender.map(({ id, name }) =>
  ({ id, name, ...gebiet(daten, qx, kreise.filter(k => id === "de" || k.id.startsWith(id)).map(k => k.nuts), jahre) }));

// Alle Regionen (NUTS 3) mit vollständigen Angaben. daten: { m: { sterbefaelle, bevoelkerung }, w: … }, qx: { m, w }
export function regionen(daten, qx, jahre) {
  const namen = daten.m.bevoelkerung.regionen;
  return Object.keys(namen).filter(id => /^[A-Z]{2}\w{3}$/.test(id) && LAND[id.slice(0, 2)] && !UEBERSEE.test(id) && !/\(NUTS \d{4}\)/.test(namen[id]) && !/Extra-Regio/i.test(namen[id]))
    .flatMap(id => {
      const werte = gebiet(daten, qx, [id], jahre);
      return werte ? [{ id, name: namen[id], land: id.slice(0, 2), ...werte }] : [];
    }).sort((a, b) => a.id.localeCompare(b.id));
}
