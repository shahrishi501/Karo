import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { templates } from "./constants/templates.ts";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const base = process.env.KARIGAR_TEST_BASE || "http://localhost:3138";
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForFunction(
      () => document.querySelector(".hero img").naturalWidth > 0,
    );
    await page.waitForTimeout(650);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if ([390, 1280].includes(width))
      await page.screenshot({
        path: "/tmp/genie" + width + ".png",
        fullPage: true,
      });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Shift by one hour");
  await page.getByText("08:00", { exact: true }).waitFor();
  await click("Restore times");
  await click("Draft a follow-up");
  await page.getByText(/Hi Samkit/).waitFor();
  for (const group of ["Study", "Personal", "Work"]) {
    await click(group);
    assert.equal(await page.locator(".template").count(), 3);
  }
  await click("All");
  assert.equal(await page.locator(".template").count(), 9);
  await page.getByText("Listen to your day", { exact: true }).click();
  await page.getByText(/Play the daily brief/).waitFor();
  for (const { key, title } of templates) {
    await page.locator(".template").filter({ hasText: title }).click();
    await page
      .locator('#sample-plan a[href="/today?template=' + key + '"]')
      .waitFor();
    assert((await page.locator("#sample-plan p").count()) >= 2);
  }
  for (const route of ["today", "chat", "memory", "profile", "onboarding"]) {
    await page.goto(base + "/" + route);
    await page.waitForURL("**/#features");
  }
  for (const path of ["/api/chat", "/api/assistant", "/api/assistant/live"]) {
    const result = await page.request.post(base + path, {
      headers: { origin: base },
      data: { text: "hi" },
    });
    assert.equal(result.status(), 401);
  }
  console.log(
    "Passed 4 widths, demo controls, 9 sample templates, guest redirects and API checks",
  );
} finally {
  await browser.close();
}
