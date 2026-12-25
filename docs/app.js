import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { ERSTER, NAMEN, anteil, begrenzt, besserAls, ergebnis, fuenftel, lies, platz, stufe, stufen, suche, tafel, verteilung } from "./rechnen.js";

const $ = id => document.getElementById(id);
const element = (name, text = "", klasse = "") => Object.assign(document.createElement(name), { textContent: text, className: klasse });
const svg = (name, angaben = {}, text = "") => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(angaben)) e.setAttribute(k, v);
  e.textContent = text;
  return e;
};
const zahl = (n, stellen = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const jahre = n => { const t = zahl(n); return `${t} ${t === "1,0" ? "Jahr" : "Jahre"}`; };
const euro = n => `${zahl(n, 0)} €`;
const heute = new Date().getFullYear();
// Anteile als „45 von 100“. Kleine Anteile nicht auf 0 runden.
const vonHundert = a => a > 0 && a < .005 ? "weniger als 1" : a < 1 && a >= .995 ? "mehr als 99" : zahl(a * 100, 0);

let tafeln, kreise, europa, orte, laender, letzter; // laender: Vergleichswerte aus denselben Jahren wie die Kreise
const jetzt = { ansicht: "ich", g: "w", jahrgang: 1970, eltern: 1940, kinder: 2000, kreis: null, ort: "" };

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}
const erster = () => Math.max(ERSTER, heute - 100);
const jahrgang = text => { const j = /^\s*\d{4}\s*$/.test(text) ? Number(text) : NaN; return j >= erster() && j <= letzter ? j : null; };

function gross(id, wert) {
  $(id).replaceChildren(zahl(wert), element("small", "Jahre"));
}
function tabelle(id, kopf, zeilen) {
  const k = element("thead"), r = element("tbody"), zelle = (name, text, scope) => { const z = element(name, text); if (scope) z.scope = scope; return z; };
  const oben = element("tr");
  oben.append(...kopf.map(t => zelle("th", t, "col")));
  k.append(oben);
  r.append(...zeilen.map(z => { const tr = element("tr"); tr.append(...z.map((t, i) => i ? zelle("td", t) : zelle("th", t, "row"))); return tr; }));
  $(id).replaceChildren(k, r);
}
function eintrag({ name, unten, rechts, klein, klick }) {
  const punkt = element("li"), zeile = element(klick ? "button" : "div", "", "eintrag"), n = element("span", name, "name"), r = element("span", rechts, "rechts");
  if (unten) n.append(element("small", unten));
  if (klein) r.append(element("small", klein));
  if (klick) { zeile.type = "button"; zeile.addEventListener("click", klick); }
  zeile.append(n, r);
  punkt.append(zeile);
  return punkt;
}

/* Hinweis neben dem Zeiger */
function tippe(ereignis, titel, text) {
  const t = $("tipp");
  t.replaceChildren(element("strong", titel), text);
  t.hidden = false;
  t.style.left = `${Math.max(8, Math.min(ereignis.pageX + 14, document.documentElement.clientWidth - t.offsetWidth - 8))}px`;
  t.style.top = `${ereignis.pageY - t.offsetHeight - 12}px`;
}
const versteckeTipp = () => { $("tipp").hidden = true; };

/* Achsen: feld = { b, h, l, r, o, u } mit Rändern links, rechts, oben, unten */
function achsen(id, feld, [x0, x1], [y0, y1]) {
  const bild = $(id), x = v => feld.l + (v - x0) / (x1 - x0) * (feld.b - feld.l - feld.r), y = v => feld.h - feld.u - (v - y0) / (y1 - y0) * (feld.h - feld.o - feld.u);
  bild.setAttribute("viewBox", `0 0 ${feld.b} ${feld.h}`);
  bild.replaceChildren();
  const plus = (name, angaben, text) => { const e = svg(name, angaben, text); bild.append(e); return e; };
  return {
    x, y, plus,
    waagerecht: (werte, text = String) => werte.forEach(v => { plus("line", { x1: feld.l, x2: feld.b - feld.r, y1: y(v), y2: y(v), class: "netz" }); plus("text", { x: feld.l - 6, y: y(v) + 4, "text-anchor": "end" }, text(v)); }),
    unten: (werte, text = String) => werte.forEach(v => plus("text", { x: x(v), y: feld.h - feld.u + 18, "text-anchor": "middle" }, text(v))),
    // Wert auf der x-Achse unter dem Zeiger
    wert: e => { const r = bild.getBoundingClientRect(); return x0 + ((e.clientX - r.left) / r.width * feld.b - feld.l) / (feld.b - feld.l - feld.r) * (x1 - x0); },
    stelle: e => { const r = bild.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * feld.b, (e.clientY - r.top) / r.height * feld.h]; },
  };
}
const breit = () => $("kurve-karte").clientWidth > 640 || innerWidth > 800;
const schmal = () => innerWidth < 500 ? 350 : 440; // Zeichenbreite, damit die Schrift auf dem Handy lesbar bleibt
const pfad = punkte => punkte.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/* Ich */
function zeigeIch() {
  const { g, jahrgang: j } = jetzt, e = ergebnis(tafeln, g, j, heute), gruppe = NAMEN[g];
  $("ich").classList.toggle("w-farbe", g === "w");
  $("ich").classList.toggle("m-farbe", g === "m");
  $("ich-titel").textContent = `${gruppe} des Jahrgangs ${j}`;
  gross("wert", e.erreicht);
  $("erklaerung").textContent = `werden sie im Schnitt alt. Je nachdem, wie stark die Sterblichkeit weiter sinkt, sind es ${zahl(e.von)} bis ${zahl(e.bis)} Jahre.`;
  $("noch").textContent = `Im Schnitt ${zahl(e.noch, 0) === "1" ? "bleibt noch etwa 1 Jahr" : `bleiben noch ${zahl(e.noch, 0)} Jahre`}.`;
  const plus = e.erreicht - e.geburt;
  $("vorsprung").textContent = plus >= .5 ? `Bei der Geburt waren es ${zahl(e.geburt)} Jahre. Der Wert steigt mit dem Alter, weil Sie viele Risiken schon hinter sich haben.` : "";
  const waehlbar = e.alter < 99;
  $("chance").hidden = $("kurve-karte").hidden = !waehlbar;
  if (!waehlbar) return;
  const regler = $("ziel"), alt = Number(regler.value);
  regler.min = e.alter + 1;
  regler.value = Math.max(alt, e.alter + 1);
  tabelle("kurve-tabelle", ["Alter", "Von 100 leben noch"], Array.from({ length: 101 }, (_, i) => i).filter(i => i > e.alter && i % 5 === 0).map(i => [`${i} Jahre`, vonHundert(anteil(e.tafel, e.alter, i))]));
  zeigeZiel();
}

function zeigeZiel() {
  const { g, jahrgang: j } = jetzt, e = ergebnis(tafeln, g, j, heute), ziel = Number($("ziel").value), a = anteil(e.tafel, e.alter, ziel), text = vonHundert(a);
  $("chance-titel").textContent = `${text[0].toUpperCase()}${text.slice(1)} von 100 ${NAMEN[g].replace("Männer", "Männern")} werden ${ziel} oder älter`;
  $("ziel-wert").textContent = `${ziel} Jahre`;
  $("ziel").setAttribute("aria-valuetext", `${ziel} Jahre, ${text} von 100`);
  const an = Math.round(a * 100);
  [...$("punkte").children].forEach((p, i) => p.classList.toggle("an", i < an));
  // Kurve
  $("kurve-titel").textContent = `Wie viele Ihres Jahrgangs ein Alter erreichen`;
  const feld = breit() ? { b: 960, h: 300, l: 44, r: 20, o: 24, u: 28 } : { b: 360, h: 260, l: 36, r: 14, o: 24, u: 28 };
  const k = achsen("kurve", feld, [e.alter, 100], [0, 100]);
  k.waagerecht([0, 25, 50, 75, 100]);
  const schritt = 100 - e.alter > 50 ? (breit() ? 10 : 20) : 100 - e.alter > 20 ? 10 : 5;
  k.unten(Array.from({ length: 101 }, (_, i) => i).filter(i => i >= e.alter && i % schritt === 0));
  const punkte = Array.from({ length: 101 - e.alter }, (_, i) => [k.x(e.alter + i), k.y(100 * anteil(e.tafel, e.alter, e.alter + i))]);
  k.plus("path", { class: "flaeche", d: `${pfad(punkte)}L${k.x(100)} ${k.y(0)}L${k.x(e.alter)} ${k.y(0)}z` });
  k.plus("path", { class: `linie ${g}`, d: pfad(punkte) });
  k.plus("line", { class: "lot", x1: k.x(ziel), x2: k.x(ziel), y1: feld.o - 4, y2: k.y(0) });
  k.plus("circle", { class: `marke ${g}`, cx: k.x(ziel), cy: k.y(100 * a), r: 6 });
  const links = k.x(ziel) > feld.b * .6;
  k.plus("text", { class: "stark", x: k.x(ziel) + (links ? 4 : -4), y: feld.o - 10, "text-anchor": links ? "end" : "start" }, `${ziel} Jahre: ${text} von 100`);
  $("kurve").setAttribute("aria-label", `Kurve: Von 100 heute lebenden ${NAMEN[g].replace("Männer", "Männern")} des Jahrgangs ${j} werden ${text} mindestens ${ziel} Jahre alt.`);
  $("kurve").onpointerdown = $("kurve").onpointermove = ereignis => {
    if (ereignis.type === "pointermove" && ereignis.pointerType === "mouse" ? false : ereignis.type === "pointermove" && !ereignis.buttons) return;
    const neu = Math.round(Math.min(100, Math.max(e.alter + 1, k.wert(ereignis))));
    if (neu !== Number($("ziel").value)) { $("ziel").value = neu; zeigeZiel(); }
  };
}

/* Familie */
function zeigeFamilie() {
  const { g, jahrgang: j, eltern, kinder } = jetzt;
  const e0 = (geschlecht, jahr) => tafel(tafeln, geschlecht, 2, jahr).e0;
  const zeile = (name, geschlecht, jahr, ich) => {
    const e = ergebnis(tafeln, geschlecht, jahr, heute);
    const li = eintrag({ name, unten: `Jahrgang ${jahr}, dieses Jahr ${e.alter}`, rechts: jahre(e.erreicht), klein: `bei Geburt ${zahl(e.geburt)}` });
    if (ich) li.className = "ich";
    return li;
  };
  $("familie-liste").replaceChildren(zeile("Mutter", "w", eltern), zeile("Vater", "m", eltern), zeile("Sie", g, j, true), zeile("Tochter", "w", kinder), zeile("Sohn", "m", kinder));
  const mehr = { w: e0("w", kinder) - e0("w", eltern), m: e0("m", kinder) - e0("m", eltern) };
  $("familie-text").textContent = mehr.w > 0 && mehr.m > 0 ? `Von Geburt an gerechnet leben Frauen des Jahrgangs ${kinder} ${jahre(mehr.w)} länger als Frauen des Jahrgangs ${eltern}. Bei Männern sind es ${jahre(mehr.m)}.` : "Wählen Sie die Geburtsjahre Ihrer Eltern und Kinder.";
  const alle = Array.from({ length: letzter - ERSTER + 1 }, (_, i) => ERSTER + i);
  tabelle("verlauf-tabelle", ["Jahrgang", "Frauen", "Männer"], alle.filter(a => a % 10 === 0 || a === ERSTER || a === letzter).map(a => [String(a), zahl(e0("w", a)), zahl(e0("m", a))]));
  const k = achsen("verlauf", { b: schmal(), h: 300, l: 30, r: 14, o: 22, u: 28 }, [ERSTER, letzter], [60, 90]);
  k.waagerecht([60, 70, 80, 90]);
  k.unten([1930, 1950, 1970, 1990, 2010]);
  for (const x of ["w", "m"]) k.plus("path", { class: `linie ${x}`, d: pfad(alle.map(a => [k.x(a), k.y(e0(x, a))])) });
  for (const jahr of new Set([eltern, j, kinder])) {
    k.plus("line", { class: "netz", x1: k.x(jahr), x2: k.x(jahr), y1: k.y(e0("w", jahr)), y2: k.y(60) });
    for (const x of ["w", "m"]) {
      k.plus("circle", { class: `marke ${x}`, cx: k.x(jahr), cy: k.y(e0(x, jahr)), r: 5 });
      const rand = k.x(jahr) < 50 ? "start" : k.x(jahr) > schmal() - 40 ? "end" : "middle";
      k.plus("text", { class: "stark", x: k.x(jahr), y: k.y(e0(x, jahr)) + (x === "w" ? -11 : 22), "text-anchor": rand }, zahl(e0(x, jahr)));
    }
  }
  $("verlauf").setAttribute("aria-label", `Lebenserwartung bei Geburt nach Jahrgang. Frauen: ${zahl(e0("w", ERSTER))} Jahre für ${ERSTER}, ${zahl(e0("w", letzter))} für ${letzter}. Männer: ${zahl(e0("m", ERSTER))} und ${zahl(e0("m", letzter))}.`);
  $("verlauf").onpointermove = $("verlauf").onpointerdown = ereignis => {
    const jahr = Math.round(Math.min(letzter, Math.max(ERSTER, k.wert(ereignis))));
    tippe(ereignis, `Jahrgang ${jahr}`, `Frauen ${zahl(e0("w", jahr))}, Männer ${zahl(e0("m", jahr))}`);
  };
}

/* Wohnort */
function waehle(id, ort = "") {
  Object.assign(jetzt, { kreis: id, ort });
  versteckeTipp();
  $("ort").value = kreise.get(id).name;
  zeigeWohnort();
}
// Auf dem Handy steht das Ergebnis über der Karte. Dann dorthin springen.
function zumErgebnis() {
  const oben = $("ort-titel").getBoundingClientRect().top;
  if (oben < 0 || oben > innerHeight * .8) $("ort-titel").scrollIntoView({ block: "center" });
  $("ort-titel").focus({ preventScroll: true });
}

function zeigeWohnort() {
  const { g, kreis: id } = jetzt, gruppe = NAMEN[g], alle = [...kreise.values()], werte = alle.map(k => k[g]), k = kreise.get(id), de = laender.find(l => l.id === "de");
  const sortiert = alle.toSorted((a, b) => b[g] - a[g]), hoch = sortiert[0], tief = sortiert.at(-1), dativ = g === "m" ? "Männern" : "Frauen";
  $("wohnort").classList.toggle("w-farbe", g === "w");
  $("wohnort").classList.toggle("m-farbe", g === "m");
  if (k) {
    const land = laender.find(l => l.id === id.slice(0, 2)), abstand = k[g] - de[g], spanne = k[`f${g}`], sicher = Math.abs(abstand) > spanne;
    $("ort-titel").textContent = jetzt.ort && !k.name.includes(jetzt.ort) ? `${jetzt.ort}, ${k.name}` : k.name;
    gross("ort-wert", k[g]);
    $("ort-text").textContent = `Lebenserwartung neugeborener ${g === "w" ? "Mädchen" : "Jungen"}, Platz ${platz(werte, k[g])} von ${alle.length} Kreisen.`;
    $("ort-urteil").textContent = Math.abs(abstand) < .05 ? "Genau im deutschen Schnitt." : `${jahre(Math.abs(abstand))} ${abstand > 0 ? "mehr" : "weniger"} als im deutschen Schnitt (${zahl(de[g])})${sicher ? "." : ", das kann noch Zufall sein."}`;
    $("ort-genau").textContent = `Mit Zufallsschwankung ${zahl(k[g] - spanne)} bis ${zahl(k[g] + spanne)} Jahre.${land.name === k.name ? "" : ` ${land.name} insgesamt: ${zahl(land[g])}.`}`;
  } else {
    $("ort-titel").textContent = "Unterschied zwischen den Kreisen";
    gross("ort-wert", hoch[g] - tief[g]);
    $("ort-text").textContent = `liegen bei ${dativ} zwischen ${hoch.name} (${zahl(hoch[g])}) und ${tief.name} (${zahl(tief[g])}).`;
    $("ort-urteil").textContent = "Und bei Ihnen? Geben Sie oben Ihren Wohnort ein.";
    $("ort-genau").textContent = `Deutscher Schnitt: ${zahl(de[g])} Jahre.`;
  }
  const zeile = x => eintrag({ name: x.name, rechts: zahl(x[g]), klick: () => { waehle(x.id); zumErgebnis(); } });
  $("oben").replaceChildren(...sortiert.slice(0, 5).map(zeile));
  $("unten").replaceChildren(...sortiert.slice(-5).reverse().map(zeile));
  tabelle("kreis-tabelle", ["Kreis", "Frauen", "Männer", "Einkommen"], alle.toSorted((a, b) => a.name.localeCompare(b.name, "de")).map(x => [x.name, zahl(x.w), zahl(x.m), euro(x.euro)]));

  // Karte
  const grenzen = stufen(werte);
  $("karte-titel").textContent = `Wo ${gruppe} am längsten leben`;
  for (const p of $("landkarte").querySelectorAll("[data-id]")) p.setAttribute("class", `s${stufe(kreise.get(p.dataset.id)[g], grenzen)}`);
  $("landkarte").querySelectorAll(".rahmen").forEach(r => r.setAttribute("d", k?.d ?? ""));
  $("stufen").replaceChildren(...[0, 1, 2, 3, 4].map(i => element("li", i === 0 ? `unter ${zahl(grenzen[0])}` : i === 4 ? `ab ${zahl(grenzen[3])}` : `ab ${zahl(grenzen[i - 1])}`, `s${i}`)));

  // Europa
  const alleWerte = europa.map(r => r[g]), wert = k?.[g] ?? de[g], anteilUnter = besserAls(alleWerte, wert), zehntel = [...alleWerte].sort((a, b) => b - a)[Math.floor(alleWerte.length / 10)];
  const spitze = werte.filter(w => w >= zehntel).length;
  $("europa-titel").textContent = `${k ? k.name : "Deutschland"} im europäischen Vergleich`;
  $("europa-text").textContent = `Der Wert liegt höher als in ${vonHundert(anteilUnter)} von 100 europäischen Regionen. Zum besten Zehntel Europas ${spitze === 0 ? `gehört bei ${dativ} kein einziger deutscher Kreis` : spitze === 1 ? `gehört bei ${dativ} nur ein deutscher Kreis` : `gehören bei ${dativ} ${spitze} der ${alle.length} deutschen Kreise`}.`;
  const v = verteilung(alleWerte), max = Math.ceil(Math.max(...v.map(s => s.anzahl)) / 100) * 100, a = achsen("europa", { b: schmal(), h: 240, l: 36, r: 10, o: 26, u: 28 }, [v[0].ab, v.at(-1).ab + 1], [0, max]);
  a.waagerecht([0, max / 2, max]);
  a.unten(v.map(s => s.ab).filter(x => x % 5 === 0));
  for (const s of v) if (s.anzahl) {
    const an = Math.floor(wert) === s.ab, breite = a.x(s.ab + 1) - a.x(s.ab) - 2, hoehe = a.y(0) - a.y(s.anzahl);
    a.plus("rect", { class: `saeule${an ? " an" : ""}`, x: a.x(s.ab) + 1, y: a.y(s.anzahl), width: breite, height: hoehe, rx: Math.min(4, hoehe / 2) });
    if (an) a.plus("text", { class: "stark", x: a.x(s.ab + .5), y: a.y(s.anzahl) - 8, "text-anchor": "middle" }, zahl(wert));
  }
  $("europa").setAttribute("aria-label", `Verteilung der Lebenserwartung in ${europa.length} europäischen Regionen, von ${zahl(Math.min(...alleWerte))} bis ${zahl(Math.max(...alleWerte))} Jahre.`);
  $("europa-hinweis").textContent = `Zahl der Regionen je Lebenserwartung, ${gruppe}. ${zahl(europa.length, 0)} Regionen in ${new Set(europa.map(r => r.land)).size} Ländern, in Deutschland die Kreise.`;
  $("europa").onpointermove = $("europa").onpointerdown = ereignis => {
    const s = v.find(x => x.ab === Math.floor(a.wert(ereignis)));
    if (s) tippe(ereignis, `${s.ab} bis unter ${s.ab + 1} Jahre`, `${s.anzahl} ${s.anzahl === 1 ? "Region" : "Regionen"}`); else versteckeTipp();
  };

  // Einkommen
  const f = fuenftel(alle, g), y0 = Math.floor(tief[g]) - 1, y1 = Math.ceil(hoch[g]) + 1, e = alle.map(x => x.euro), x0 = Math.floor(Math.min(...e) / 250) * 250, x1 = Math.ceil(Math.max(...e) / 250) * 250;
  $("geld-titel").textContent = f.reich > f.arm ? "Wo das Einkommen höher ist, leben die Menschen länger" : "Einkommen und Lebenserwartung";
  $("geld-text").textContent = `Im Fünftel der Kreise mit dem höchsten Einkommen werden ${gruppe} im Schnitt ${zahl(f.reich)} Jahre alt, im Fünftel mit dem niedrigsten ${zahl(f.arm)}.${k ? ` Verfügbar sind in ${k.name} ${euro(k.euro)} im Monat je Einwohner.` : ""}`;
  const w = achsen("geld", { b: schmal(), h: 280, l: 30, r: 14, o: 24, u: 46 }, [x0, x1], [y0, y1]);
  w.waagerecht(Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i).filter(i => i % 2 === 0));
  w.unten([1500, 2000, 2500, 3000, 3500].filter(i => i >= x0 && i <= x1), n => euro(n));
  w.plus("text", { x: schmal() / 2 + 8, y: 276, "text-anchor": "middle" }, "Verfügbares Einkommen je Einwohner im Monat");
  for (const x of alle) w.plus("circle", { class: "wolke", cx: w.x(x.euro).toFixed(1), cy: w.y(x[g]).toFixed(1), r: 3.5 });
  if (k) {
    w.plus("circle", { class: `marke ${g}`, cx: w.x(k.euro), cy: w.y(k[g]), r: 7 });
    const rechts = w.x(k.euro) > schmal() * .55;
    w.plus("text", { class: "stark", x: w.x(k.euro) + (rechts ? -12 : 12), y: w.y(k[g]) + 4, "text-anchor": rechts ? "end" : "start" }, k.name);
  }
  $("geld").setAttribute("aria-label", `Punktwolke der Kreise nach Einkommen und Lebenserwartung. Alle Werte stehen auch in der Tabelle der Kreise.`);
  const naechster = ereignis => {
    const [px, py] = w.stelle(ereignis), weit = x => Math.hypot(w.x(x.euro) - px, w.y(x[g]) - py), n = alle.reduce((a, b) => weit(b) < weit(a) ? b : a);
    return weit(n) < 24 ? n : null;
  };
  $("geld").onpointermove = ereignis => { const n = naechster(ereignis); if (n) tippe(ereignis, n.name, `${jahre(n[g])}, ${euro(n.euro)}`); else versteckeTipp(); };
  $("geld").onclick = ereignis => { const n = naechster(ereignis); if (n) waehle(n.id); };
}

function baueKarte(karte) {
  const masse = karte.find(k => k.id === "masse"), bild = $("landkarte");
  bild.setAttribute("viewBox", `-4 -4 ${masse.breite + 8} ${masse.hoehe + 8}`);
  bild.append(...karte.filter(k => k.d).map(k => svg("path", { d: k.d, "data-id": k.id })), svg("path", { class: "rahmen" }), svg("path", { class: "rahmen" }));
  bild.addEventListener("pointermove", e => {
    const k = kreise.get(e.target.dataset?.id);
    if (k) tippe(e, k.name, jahre(k[jetzt.g])); else versteckeTipp();
  });
  bild.addEventListener("click", e => { if (e.target.dataset?.id) { waehle(e.target.dataset.id); zumErgebnis(); } });
}

/* Ansichten */
function zeige() {
  versteckeTipp();
  for (const a of ["ich", "familie", "wohnort"]) $(a).hidden = a !== jetzt.ansicht;
  for (const a of $("tabs").children) a.toggleAttribute("aria-current", a.dataset.ansicht === jetzt.ansicht);
  for (const a of $("tabs").querySelectorAll("[aria-current]")) a.setAttribute("aria-current", "page");
  ({ ich: zeigeIch, familie: zeigeFamilie, wohnort: zeigeWohnort })[jetzt.ansicht]();
}
const ausAdresse = () => { const h = location.hash.slice(1); jetzt.ansicht = ["ich", "familie", "wohnort"].includes(h) ? h : "ich"; };
function wechsle(ansicht) {
  if (jetzt.ansicht !== ansicht) history.pushState(null, "", `#${ansicht}`);
  jetzt.ansicht = ansicht;
  zeige();
}

/* Suche nach dem Wohnort */
let treffer = [], aktiv = -1;
function markiere(nr) {
  aktiv = nr;
  [...$("treffer").children].forEach((li, i) => li.setAttribute("aria-selected", i === nr));
  if (nr < 0) return $("ort").removeAttribute("aria-activedescendant");
  $("ort").setAttribute("aria-activedescendant", `t${nr}`);
  $("treffer").children[nr].scrollIntoView({ block: "nearest" });
}
function schliesse() {
  $("treffer").hidden = true;
  $("ort").setAttribute("aria-expanded", "false");
  markiere(-1);
}
function uebernimm(t) {
  waehle(t.id, t.ort && !/^\d/.test(t.ort) ? t.ort : "");
  if (t.ort) $("ort").value = t.ort;
  $("ort-status").textContent = "";
  schliesse();
  wechsle("wohnort");
}
function schlageVor() {
  const text = $("ort").value, nummer = /^\s*\d{5}\s*$/.test(text);
  if (!text.trim() && jetzt.kreis) { Object.assign(jetzt, { kreis: null, ort: "" }); zeige(); }
  treffer = suche(text, [...kreise.values()], orte);
  $("treffer").replaceChildren(...treffer.map((t, i) => {
    const li = Object.assign(element("li", t.ort ?? t.name), { id: `t${i}` });
    li.setAttribute("role", "option");
    if (t.ort) li.append(element("small", t.name));
    li.addEventListener("pointerdown", e => e.preventDefault());
    li.addEventListener("click", () => uebernimm(t));
    return li;
  }));
  markiere(-1);
  $("treffer").hidden = !treffer.length;
  $("ort").setAttribute("aria-expanded", String(treffer.length > 0));
  const leer = !treffer.length && (nummer || (!/^\s*\d/.test(text) && text.trim().length > 2));
  $("ort-status").textContent = leer ? "Diesen Ort kennen wir nicht. Bitte prüfen Sie die Schreibweise." : "";
  // Eine vollständige Postleitzahl braucht keinen weiteren Schritt.
  if (treffer.length === 1 && nummer) uebernimm(treffer[0]);
}

// Prüft ein Feld mit einem Geburtsjahr. Solange noch getippt wird, erscheint keine Meldung.
function leseJahr(feld, status) {
  const j = jahrgang(feld.value), falsch = j === null && feld.value.trim().length >= 4;
  $(status).textContent = falsch ? `Bitte geben Sie ein Jahr von ${erster()} bis ${letzter} ein.` : "";
  feld.setAttribute("aria-invalid", String(falsch));
  return j;
}

$("form").addEventListener("submit", e => e.preventDefault());
if (parent !== window) document.documentElement.classList.add("eingebettet");
try {
  const [quellen, werte, kohorte, amtlich, l, e, karte, geld, o] = await Promise.all(["quellen.json", "werte.json", "kohorte.json", "laender.json", "vergleich.json", "europa.json", "karte.json", "einkommen.json", "orte.json"].map(lade));
  [tafeln, laender, europa, orte] = [lies(kohorte), l, e, o];
  letzter = Math.min(heute, Math.max(...kohorte.map(t => t.j)));
  const jeNuts = new Map(e.map(r => [r.id, r])), jeKreis = new Map(geld.map(x => [x.id, x.euro]));
  kreise = new Map(karte.filter(k => k.d).map(k => [k.id, { ...jeNuts.get(k.nuts), id: k.id, name: k.name, d: k.d, euro: jeKreis.get(k.id) }]));

  $("quellen").replaceChildren(...quellen.map(q => {
    const punkt = element("li");
    punkt.append(Object.assign(element("a", q.name), { href: q.url, rel: "noopener" }), ` Stand ${standText(q.stand)}. Lizenz: `,
      Object.assign(element("a", q.lizenz.name), { href: q.lizenz.url, rel: "noopener" }), ".");
    return punkt;
  }));
  $("warnung").hidden = !(quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q)) || (Object.keys(werte.werte).length > 0 && ueberfaellig(werte.pruefenBis)));
  const stand = id => Number(quellen.find(q => q.id === id).stand.slice(0, 4)), zeitraum = j => `${j - 2} bis ${j}`;
  for (const e of document.querySelectorAll(".jahre")) e.textContent = zeitraum(stand("eurostat"));
  $("geld-jahr").textContent = stand("inkar");
  $("periode").textContent = zeitraum(stand("laender"));
  const ganz = amtlich.find(x => x.id === "de");
  $("amtlich").textContent = `${zahl(ganz.w)} Jahre für Frauen und ${zahl(ganz.m)} für Männer`;
  $("punkte").append(...Array.from({ length: 100 }, () => element("i")));
  baueKarte(karte);

  const familie = () => { Object.assign(jetzt, { eltern: begrenzt(jetzt.jahrgang - 30, letzter, heute), kinder: begrenzt(jetzt.jahrgang + 30, letzter, heute) }); $("eltern").value = jetzt.eltern; $("kinder").value = jetzt.kinder; };
  const liesAngaben = () => {
    const j = leseJahr($("jahrgang"), "jahrgang-status");
    jetzt.g = document.querySelector("[name=geschlecht]:checked").value;
    if (j !== null && j !== jetzt.jahrgang) { jetzt.jahrgang = j; familie(); }
  };
  familie();
  liesAngaben();
  ausAdresse();
  zeige();

  addEventListener("popstate", () => { ausAdresse(); zeige(); });
  $("tabs").addEventListener("click", ereignis => {
    const ziel = ereignis.target.closest("a");
    if (!ziel) return;
    ereignis.preventDefault();
    wechsle(ziel.dataset.ansicht);
  });
  $("jahrgang").addEventListener("input", () => { liesAngaben(); zeige(); });
  for (const r of document.querySelectorAll("[name=geschlecht]")) r.addEventListener("change", () => { liesAngaben(); zeige(); });
  for (const id of ["eltern", "kinder"]) $(id).addEventListener("input", () => {
    const j = leseJahr($(id), "familie-status");
    if (j !== null) { jetzt[id] = j; zeigeFamilie(); }
  });
  $("ziel").addEventListener("input", zeigeZiel);
  for (const id of ["jahrgang", "eltern", "kinder", "ort"]) $(id).addEventListener("focus", () => $(id).select());
  for (const id of ["verlauf", "europa", "geld", "landkarte"]) $(id).addEventListener("pointerleave", versteckeTipp);
  addEventListener("scroll", versteckeTipp, { passive: true });
  let breite = innerWidth;
  addEventListener("resize", () => { if (breite !== innerWidth) { breite = innerWidth; zeige(); } });
  $("ort").addEventListener("input", schlageVor);
  if ($("ort").value) schlageVor();
  $("ort").addEventListener("blur", schliesse);
  $("ort").addEventListener("keydown", ereignis => {
    if (ereignis.key === "Escape") return schliesse();
    if (ereignis.key === "Enter") {
      ereignis.preventDefault();
      if (!$("treffer").hidden && treffer.length) uebernimm(treffer[Math.max(aktiv, 0)]);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(ereignis.key) || $("treffer").hidden) return;
    ereignis.preventDefault();
    markiere((aktiv + (ereignis.key === "ArrowDown" ? 1 : aktiv < 0 ? 0 : -1) + treffer.length) % treffer.length);
  });
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "wie-alt-werde-ich:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
