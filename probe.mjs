const j = async (pfad, b) => { const r = await fetch("https://www.inkar.de/" + pfad, b && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(60000) }); const t = await r.json(); return typeof t === "string" ? JSON.parse(t) : t; };
try {
  const b = await j("Wizard/GetBereiche", { SpaceCollection: [{ level: "KRE" }] });
  const bereiche = Object.values(b)[0]; console.log("BEREICHE", JSON.stringify(bereiche).slice(0, 1500));
  for (const x of bereiche) {
    const id = x.ID ?? x.BereichID ?? x.id;
    const v = Object.values(await j("Wizard/GetIndikatorenZuBereich", { bereichsID: String(id), wiz: "{SpaceCollection:[{level:§KRE§}]}" }))[0] ?? [];
    for (const i of v) if (/lebenserw|sterb|einkommen|raucher|arbeitslosenquote|bip/i.test(JSON.stringify(i))) console.log("IND", id, JSON.stringify(i).slice(0, 700));
  }
} catch (e) { console.log(e, e.cause); process.exit(1); }
