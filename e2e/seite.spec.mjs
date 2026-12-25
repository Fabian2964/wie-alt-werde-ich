import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Allgemeine Prüfungen, gelten für jede Themenseite.
const ANSICHTEN = ["ich", "familie", "wohnort"];
const bereit = page => expect(page.locator("#quellen li").first()).toBeAttached();

for (const farbe of ["light", "dark"]) for (const ansicht of ANSICHTEN) {
  test(`${ansicht} ist barrierefrei und zeigt keine Fehler (${farbe})`, async ({ page }) => {
    const fehler = [];
    page.on("console", m => m.type() === "error" && fehler.push(m.text()));
    page.on("pageerror", e => fehler.push(e.message));
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto(`/#${ansicht}`);
    await bereit(page);
    if (ansicht === "wohnort") await page.getByLabel("Wohnort").fill("60311");
    for (const auf of await page.locator("details > summary:visible").all()) await auf.click();
    // Vor axe prüfen: Testwerkzeuge fügen eigene Stile ein, die die Inhaltsrichtlinie in WebKit meldet.
    expect(fehler).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" | ")}`)).toEqual([]);
  });

  test(`${ansicht} legt ein Bild ab (${farbe})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto(`/#${ansicht}`);
    await bereit(page);
    if (ansicht === "wohnort") await page.getByLabel("Wohnort").fill("60311");
    await page.screenshot({ path: `bilder/${info.project.name}-${ansicht}-${farbe}.png`, fullPage: true });
  });
}

test("passt auf 320 Pixel Breite", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const ansicht of ANSICHTEN) {
    await page.goto(`/#${ansicht}`);
    await page.reload();
    await bereit(page);
    for (const auf of await page.locator("details > summary:visible").all()) await auf.click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ansicht).toBeLessThanOrEqual(0);
  }
});

test("sendet nichts nach außen", async ({ page }) => {
  const fremd = [];
  page.on("request", r => new URL(r.url()).origin !== "http://localhost:8123" && fremd.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(fremd).toEqual([]);
});

test("zeigt sofort ein Beispiel und rechnet nach der Eingabe neu", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#wert")).toHaveText("86,9Jahre");
  await page.getByLabel("Geburtsjahr").fill("1985");
  await page.getByRole("radio", { name: "Mann" }).check();
  await expect(page.locator("#ich-titel")).toHaveText("Männer des Jahrgangs 1985");
  await expect(page.locator("#wert")).toHaveText("82,8Jahre");
  await page.getByLabel("Alter wählen").fill("80");
  await expect(page.locator("#chance-titel")).toContainText("von 100 Männern werden 80 oder älter");
});

test("meldet ein unmögliches Geburtsjahr und behält das letzte Ergebnis", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#wert")).toHaveText("86,9Jahre");
  await page.getByLabel("Geburtsjahr").fill("1890");
  await expect(page.locator("#jahrgang-status")).toContainText("Bitte geben Sie ein Jahr von");
  await expect(page.locator("#wert")).toHaveText("86,9Jahre");
  for (const jahr of ["1926", "2026"]) {
    await page.getByLabel("Geburtsjahr").fill(jahr);
    await expect(page.locator("#jahrgang-status")).toHaveText("");
    await expect(page.locator("#ich-titel")).toContainText(jahr);
  }
});

test("Familie vergleicht drei Generationen", async ({ page }) => {
  await page.goto("/");
  await bereit(page);
  await page.getByRole("link", { name: "Familie" }).click();
  await expect(page.locator("#familie-liste li")).toHaveCount(5);
  await page.getByLabel("Eltern geboren").fill("1945");
  await expect(page.locator("#familie-liste li").first()).toContainText("Jahrgang 1945");
  await page.goBack();
  await expect(page.locator("#ich")).toBeVisible();
});

test("findet den Wohnort nur mit der Tastatur", async ({ page }) => {
  await page.goto("/");
  await bereit(page);
  const ort = page.getByLabel("Wohnort");
  await ort.fill("tübing");
  await ort.press("ArrowDown");
  await ort.press("Enter");
  await expect(page.locator("#ort-titel")).toContainText("Tübingen");
  await expect(page.locator("#ort-urteil")).toContainText("mehr als im deutschen Schnitt");
  await ort.fill("Atlantis");
  await expect(page.locator("#ort-status")).toContainText("kennen wir nicht");
});

test("Postleitzahl führt ohne weiteren Schritt zum Kreis, die Karte wählt einen anderen", async ({ page }) => {
  await page.goto("/");
  await bereit(page);
  await page.getByLabel("Wohnort").fill("66953");
  await expect(page.locator("#ort-titel")).toHaveText("Pirmasens");
  await page.locator('#landkarte [data-id="11000"]').click();
  await expect(page.locator("#ort-titel")).toHaveText("Berlin");
});
