// Liest einzelne Blätter aus einer Excel-Datei (.xlsx). Braucht nur das Programm unzip.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ZEICHEN = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const klar = t => t.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (ganz, dez, hex, name) =>
  dez ? String.fromCodePoint(dez) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ZEICHEN[name] ?? ganz);
const texte = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map(t => klar(t[1])).join("");
const spalte = bezug => [...bezug.replace(/\d+/g, "")].reduce((n, b) => n * 26 + b.charCodeAt(0) - 64, 0) - 1;

// Zerlegt das XML eines Blattes in Zeilen mit Text oder Zahl je Zelle.
export function zeilen(xml, geteilt) {
  return [...xml.matchAll(/<row\b[^>]*>(.*?)<\/row>/gs)].map(([, inhalt]) => {
    const zeile = [];
    for (const [, kopf, zelle] of inhalt.matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const ort = spalte(/\br="([A-Z]+\d+)"/.exec(kopf)[1]), art = /\bt="(\w+)"/.exec(kopf)?.[1];
      const wert = /<v>([^<]*)<\/v>/.exec(zelle ?? "")?.[1];
      if (art === "inlineStr") zeile[ort] = texte(zelle);
      else if (wert !== undefined) zeile[ort] = art === "s" ? geteilt[wert] : art === "str" ? klar(wert) : Number(wert);
    }
    return zeile;
  });
}

// Gibt eine Funktion zurück, die ein Blatt nach seinem Namen liest.
export function oeffne(puffer) {
  const ordner = mkdtempSync(join(tmpdir(), "xlsx-")), datei = join(ordner, "tabelle.xlsx");
  writeFileSync(datei, puffer);
  const teil = pfad => execFileSync("unzip", ["-p", datei, pfad], { maxBuffer: 2 ** 29, encoding: "utf8" });
  const mappe = teil("xl/workbook.xml"), bezuege = teil("xl/_rels/workbook.xml.rels");
  const geteilt = [...teil("xl/sharedStrings.xml").matchAll(/<si>(.*?)<\/si>/gs)].map(s => texte(s[1]));
  const blatt = name => {
    const eintrag = [...mappe.matchAll(/<sheet\b[^>]*>/g)].map(b => b[0]).find(b => klar(/\bname="([^"]*)"/.exec(b)[1]) === name);
    if (!eintrag) throw new Error(`Blatt ${name} fehlt`);
    const id = /\br:id="([^"]*)"/.exec(eintrag)[1];
    const ziel = [...bezuege.matchAll(/<Relationship\b[^>]*>/g)].map(b => b[0]).find(b => b.includes(`Id="${id}"`));
    const pfad = /\bTarget="\/?(?:xl\/)?([^"]*)"/.exec(ziel)[1];
    return zeilen(teil(`xl/${pfad}`), geteilt);
  };
  return { blatt, schliesse: () => rmSync(ordner, { recursive: true }) };
}
