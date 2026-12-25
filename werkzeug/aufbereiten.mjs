// Macht aus den Rohdateien saubere Einträge. Ohne Netz testbar.

const SPALTEN = ["Sterbewahrscheinlichkeit - qx", "Überlebenswahrscheinlichkeit - px", "Überlebende - lx", "Gestorbene - dx",
  "Bis zum Alter x+1 durchlebte Jahre - Lx", "Insgesamt noch zu durchlebende Jahre - Tx", "Durchschnittliche Lebenserwartung in Jahren - ex"];
const glatt = text => String(text ?? "").replace(/\s+/g, " ").trim();

// Eine Tafel aus dem Statistischen Bericht „Kohortensterbetafeln“: Zeilen „1980_Alter 40“ bis „1980_Alter 100 und mehr“.
// Je Jahrgang bleiben: Überlebende von einer Million je Alter 0 bis 100, Lebenserwartung bei Geburt und mit 100 Jahren.
export function kohorten(zeilen, geschlecht, variante) {
  const wort = { m: "männlich", w: "weiblich" }[geschlecht], titel = glatt(zeilen[0]?.[0]);
  if (!titel.includes(`Variante ${variante} (`) || !titel.includes(`- ${wort}`)) throw new Error(`Kohortentafel: erwartet Variante ${variante} ${wort}, gefunden „${titel.slice(0, 120)}“`);
  const kopf = zeilen.find(z => glatt(z[0]) === "Geburts_Altersjahr");
  if (!kopf || SPALTEN.some((s, i) => glatt(kopf[i + 1]) !== s)) throw new Error("Kohortentafel: Aufbau geändert, Spalten passen nicht");
  const jahrgaenge = new Map();
  for (const z of zeilen) {
    const t = /^(\d{4})_Alter (\d+)( und mehr)?$/.exec(glatt(z[0]));
    if (!t) continue;
    const jahr = Number(t[1]), alter = Number(t[2]), lx = z[3], ex = z[7];
    if (!(lx > 0) || !(ex > 0)) throw new Error(`Kohortentafel ${z[0]}: keine Zahl`);
    if (!jahrgaenge.has(jahr)) jahrgaenge.set(jahr, { g: geschlecht, v: variante, j: jahr, l: [], e: [] });
    const k = jahrgaenge.get(jahr);
    if (k.l.length !== alter || lx > (k.l.at(-1) ?? Infinity) / 10) throw new Error(`Kohortentafel ${z[0]}: Reihenfolge oder Überlebende unplausibel`);
    k.l.push(lx * 10);
    k.e.push(ex);
  }
  return [...jahrgaenge.values()].map(({ g, v, j, l, e }) => {
    if (l.length !== 101) throw new Error(`Kohortentafel ${j}: ${l.length} statt 101 Altersjahre`);
    return { g, v, j, e0: rund(e[0], 3), e100: rund(e[100], 3), l: l.map(Math.round).join(" ") };
  });
}
export const rund = (n, stellen) => Math.round(n * 10 ** stellen) / 10 ** stellen;

const LAENDER = { "Schleswig-Holstein": "01", Hamburg: "02", Niedersachsen: "03", Bremen: "04", "Nordrhein-Westfalen": "05", Hessen: "06", "Rheinland-Pfalz": "07", "Baden-Württemberg": "08", Bayern: "09", Saarland: "10", Berlin: "11", Brandenburg: "12", "Mecklenburg-Vorpommern": "13", Sachsen: "14", "Sachsen-Anhalt": "15", Thüringen: "16", Deutschland: "de" };

// Lebenserwartung bei Geburt und mit 65 Jahren je Land aus den Blättern 12613-b13 (Männer) und 12613-b14 (Frauen).
export function laender(maenner, frauen) {
  const lies = (zeilen, wort) => {
    const titel = glatt(zeilen[0]?.[0]), zeitraum = /Sterbetafel (\d{4})\/(\d{4})/.exec(titel);
    const kopf = zeilen.find(z => glatt(z[0]) === "Bundesland")?.map(glatt);
    if (!zeitraum || !titel.includes(wort) || !kopf) throw new Error(`Ländertafel ${wort}: Aufbau geändert`);
    const werte = new Map(zeilen.filter(z => LAENDER[glatt(z[0])]).map(z => [LAENDER[glatt(z[0])], [z[kopf.indexOf("0")], z[kopf.indexOf("65")]]]));
    if (werte.size !== 17) throw new Error(`Ländertafel ${wort}: ${werte.size} statt 17 Zeilen`);
    return { werte, zeitraum: `${zeitraum[1]}/${zeitraum[2]}` };
  };
  const m = lies(maenner, "männlich"), w = lies(frauen, "weiblich");
  if (m.zeitraum !== w.zeitraum) throw new Error("Ländertafeln haben verschiedene Zeiträume");
  return {
    zeitraum: m.zeitraum,
    eintraege: Object.entries(LAENDER).map(([name, id]) => {
      const [m0, m65] = m.werte.get(id), [w0, w65] = w.werte.get(id);
      for (const n of [m0, w0]) if (!(n > 70 && n < 95)) throw new Error(`Ländertafel ${name}: unplausibel (${n})`);
      return { id, name, m: m0, w: w0, m65, w65 };
    }).sort((a, b) => a.id.localeCompare(b.id)),
  };
}

// Neueste Excel-Datei auf einer Veröffentlichungsseite von Destatis: die mit der höchsten Artikelnummer.
export function neuesteDatei(html, muster) {
  const treffer = [...html.matchAll(/href="([^"]+\.xlsx[^"]*)"/g)].map(t => t[1].replaceAll("&amp;", "&")).filter(u => muster.test(u));
  if (!treffer.length) throw new Error(`Destatis: keine Datei passt zu ${muster}`);
  return treffer.sort((a, b) => muster.exec(a)[1].localeCompare(muster.exec(b)[1])).at(-1);
}

// Sterbewahrscheinlichkeiten nach Einzeljahren aus den Blättern 12613-b01 (Männer) und 12613-b02 (Frauen)
export function sterbewahrscheinlichkeiten(zeilen, wort) {
  if (!glatt(zeilen[0]?.[0]).includes(`- ${wort}`)) throw new Error(`Sterbetafel ${wort}: Aufbau geändert`);
  const qx = zeilen.filter(z => /^\d+( und mehr)?$/.test(glatt(z[0]))).map(z => z[1]);
  if (qx.length < 100 || qx.slice(0, 90).some(q => !(q > 0 && q < 0.3))) throw new Error(`Sterbetafel ${wort}: Werte unplausibel`);
  return qx;
}

const OHNE_ART = /^(Städteregion|Region)\b|kreis$/i;
export const kreisname = ({ gen, bez }) => /^(Landkreis|Kreis|Regionalverband)$/.test(bez) && !OHNE_ART.test(gen) ? `${bez} ${gen}` : gen;

// Kreisgrenzen (WFS des BKG, EPSG:25832) als SVG-Pfade auf einem Raster. Gleiche Punkte landen auf gleichen Rasterpunkten, es entstehen keine Lücken.
export function karte(geojson, breite = 1000) {
  const kreise = new Map();
  for (const f of geojson.features) {
    const { ars, nuts } = f.properties;
    if (!/^\d{5}$/.test(ars) || !/^DE\w{3}$/.test(nuts)) throw new Error(`Grenzen: Schlüssel „${ars}“, „${nuts}“ unbekannt`);
    if (!kreise.has(ars)) kreise.set(ars, { id: ars, nuts, name: kreisname(f.properties), ringe: [] });
    const flaechen = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
    kreise.get(ars).ringe.push(...flaechen.flat());
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const k of kreise.values()) for (const [x, y] of k.ringe.flat()) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = breite / (x1 - x0);
  const pfad = ring => {
    const p = ring.map(([x, y]) => [Math.round((x - x0) * f), Math.round((y1 - y) * f)]).filter(([x, y], i, alle) => !i || x !== alle[i - 1][0] || y !== alle[i - 1][1]);
    return p.length < 4 ? "" : `M${p[0].join(" ")}l${p.slice(1).map(([x, y], i) => `${x - p[i][0]} ${y - p[i][1]}`).join(" ")}z`;
  };
  // Ländergrenzen: Kanten, die zu Kreisen verschiedener Länder gehören
  return [...[...kreise.values()].sort((a, b) => a.id.localeCompare(b.id)).map(({ ringe, ...k }) => ({ ...k, d: ringe.map(pfad).join("") })),
    { id: "masse", breite, hoehe: Math.ceil((y1 - y0) * f) }];
}

// Verfügbares Einkommen je Einwohner und Monat (INKAR)
export function einkommen(daten, kreisIds) {
  const werte = new Map(daten.map(d => [d.Raumbezug === "BU" ? "de" : d["Schlüssel"], d.Wert]));
  return [...kreisIds, "de"].map(id => {
    const euro = werte.get(id);
    if (!(euro > 800 && euro < 8000)) throw new Error(`INKAR ${id}: Einkommen fehlt oder unplausibel (${euro})`);
    return { id, euro: Math.round(euro) };
  });
}
