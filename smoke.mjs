import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(50000);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("http://localhost:3138/today");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByText("Design standup").waitFor();
  await page.screenshot({ path: "/tmp/karigar.png" });
  const click = (t) => page.getByText(t, { exact: false }).first().click();
  await click("Review draft");
  await page.keyboard.press("Escape");
  await click("Exam prep");
  await click("Try an example");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Ask Genie", exact: true })
    .click();
  await click("Add to schedule");
  await page.getByLabel("Adjust schedule").click();
  await click("Shift by one hour");
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText("Design standup").waitFor();
  console.log("passed");
} finally {
  await b.close();
}
