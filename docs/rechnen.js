// Rechenkern ohne Bezug zur Oberfläche.

export const ERSTER = 1926; // ältester Jahrgang der Kohortensterbetafeln
export const NAMEN = { m: "Männer", w: "Frauen" };

// Macht aus den Einträgen von kohorte.json ein Nachschlagewerk: tafel(tafeln, "w", 2, 1970)
export function lies(eintraege) {
  return new Map(eintraege.map(t => [`${t.g}${t.v}${t.j}`, { ...t, l: t.l.split(" ").map(Number) }]));
}
export const tafel = (tafeln, geschlecht, variante, jahrgang) => tafeln.get(`${geschlecht}${variante}${jahrgang}`);

// Fernere Lebenserwartung im genauen Alter x. Wie in der amtlichen Tafel gilt: Wer in einem Jahr stirbt, lebt davon im Schnitt die Hälfte.
export function fernere(t, alter) {
  if (alter === 0) return t.e0;
  let jahre = t.l[100] * t.e100;
  for (let x = alter; x < 100; x++) jahre += (t.l[x] + t.l[x + 1]) / 2;
  return jahre / t.l[alter];
}

// Anteil derer, die heute in diesem Alter leben und das Zielalter erreichen (0 bis 1)
export const anteil = (t, alter, ziel) => ziel <= alter ? 1 : t.l[ziel] / t.l[alter];

// Alter, das die Hälfte der heute Lebenden erreicht. null, wenn es über 100 liegt.
export function haelfte(t, alter) {
  const grenze = t.l[alter] / 2;
  for (let x = alter; x < 100; x++) if (t.l[x + 1] <= grenze) return x + (t.l[x] - grenze) / (t.l[x] - t.l[x + 1]);
  return null;
}

// Persönliches Ergebnis. Als Alter zählt das Alter, das jemand im laufenden Jahr erreicht.
export function ergebnis(tafeln, geschlecht, jahrgang, jahr) {
  const alter = Math.max(0, jahr - jahrgang);
  const [niedrig, mittel, hoch] = [1, 2, 3].map(v => tafel(tafeln, geschlecht, v, jahrgang));
  if (!mittel || alter > 100) return null;
  const ende = t => alter + fernere(t, alter);
  return {
    alter, tafel: mittel, erreicht: ende(mittel), von: ende(niedrig), bis: ende(hoch),
    noch: fernere(mittel, alter), geburt: mittel.e0, haelfte: haelfte(mittel, alter),
  };
}

// Platz in einer Liste, 1 ist der höchste Wert. Gleiche Werte teilen sich den Platz.
export const platz = (werte, wert) => 1 + werte.filter(w => w > wert).length;

// Kinder und Eltern im Abstand von 30 Jahren, begrenzt auf die Jahrgänge, für die es Tafeln gibt
export const begrenzt = (jahrgang, letzter, jahr) => Math.min(letzter, Math.max(ERSTER, jahr - 100, jahrgang));

// Vier Grenzen für fünf etwa gleich große Gruppen auf der Karte
export function stufen(werte) {
  const s = [...werte].sort((a, b) => a - b);
  return [.2, .4, .6, .8].map(q => s[Math.floor(q * s.length)]);
}
export const stufe = (wert, grenzen) => grenzen.filter(g => wert >= g).length;

// Anteil der Regionen mit einem niedrigeren Wert (0 bis 1)
export const besserAls = (werte, wert) => werte.filter(w => w < wert).length / werte.length;

// Zahl der Regionen je ganzem Jahr: [{ ab: 74, anzahl: 12 }, …] ohne Lücken
export function verteilung(werte) {
  const von = Math.floor(Math.min(...werte)), bis = Math.floor(Math.max(...werte));
  return Array.from({ length: bis - von + 1 }, (_, i) => ({ ab: von + i, anzahl: werte.filter(w => Math.floor(w) === von + i).length }));
}

// Mittel der Lebenserwartung im ärmsten und im reichsten Fünftel der Kreise
export function fuenftel(kreise, g) {
  const s = [...kreise].sort((a, b) => a.euro - b.euro), n = Math.round(s.length / 5);
  const mittel = liste => liste.reduce((summe, k) => summe + k[g], 0) / liste.length;
  return { arm: mittel(s.slice(0, n)), reich: mittel(s.slice(-n)), n };
}

export const normal = t => t.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

// Schreibweisen, unter denen ein Name gefunden wird: "Göttingen" auch als "Goettingen", "St." auch als "Sankt"
function schreibweisen(name) {
  const klein = name.toLowerCase();
  const formen = [klein, klein.replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue")].map(normal);
  return [...new Set(formen.flatMap(f => [f, f.replace(/\bst /g, "sankt "), f.replace(/\bsankt /g, "st ")]))];
}

// Sucht Postleitzahl, Kreis oder Gemeinde. kreise: [{ id, name, menschen }]. Liefert höchstens acht Treffer { id, name, ort }.
export function suche(text, kreise, { plz, orte }, hoechstens = 8) {
  const t = normal(text), je = new Map(kreise.map(k => [k.id, k]));
  if (/^\d+$/.test(t)) return t.length < 5 ? [] : (plz[t] ?? []).filter(id => je.has(id)).map(id => ({ id, name: je.get(id).name, ort: t }));
  if (t.length < 2) return [];
  // 0 gleich, 1 Anfang des Namens, 2 Anfang eines Worts, sonst unendlich
  const guete = n => Math.min(...schreibweisen(n).map(f => f === t ? 0 : f.startsWith(t) ? 1 : ` ${f}`.includes(` ${t}`) ? 2 : Infinity));
  const treffer = [];
  for (const k of kreise) {
    // "München" soll die Stadt vor dem Landkreis zeigen, "Halle" die Großstadt.
    const kurz = k.name.replace(/^(Landkreis|Kreis|Region|Städteregion|Regionalverband) /, "");
    const stamm = kurz.replace(/ (\(|am |an der |im |in der ).*$/, "");
    const g = Math.min(guete(k.name) * 10, Math.min(guete(kurz), guete(stamm)) * 10 + (kurz === k.name ? 0 : 2));
    if (g < Infinity) treffer.push({ id: k.id, name: k.name, ort: null, g, n: -k.menschen });
    const gemeinden = orte[k.id] ?? [];
    if (gemeinden.length > 1) gemeinden.forEach((ort, i) => {
      const go = guete(ort) * 10 + 1;
      if (go < Infinity) treffer.push({ id: k.id, name: k.name, ort, g: go, n: i });
    });
  }
  return treffer.sort((a, b) => a.g - b.g || a.n - b.n).slice(0, hoechstens).map(({ id, name, ort }) => ({ id, name, ort }));
}
