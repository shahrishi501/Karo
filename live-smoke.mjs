import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = "http://localhost:3138";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + process.argv[2] + "%noloop",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.context().addCookies(
    Array.from({ length: 4 }, (_, i) => ({
      name: "synthetic" + i,
      value: "x".repeat(3000),
      url: base,
    })),
  );
  p.setDefaultTimeout(14000);
  p.on("pageerror", (err) => console.log(err.message));
  p.on("response", (r) => {
    if (r.url().includes("/api/assistant/")) console.log(r.status(), r.url());
  });
  if (process.argv[3] === "translate")
    await p.addInitScript(() => localStorage.setItem("voice-translate", "yes"));
  await p.goto(base + "/today");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.getByRole("button", { name: "Voice input", exact: true }).click();
  await p.waitForURL("**/chat*");
  await p.waitForFunction(
    () =>
      document
        .querySelector(".voiceLine")
        ?.innerText.match(/disconnected|limit|unavailable|tap the mic/i) ||
      document.querySelector("textarea")?.value,
  );
  console.log(await p.locator(".voiceLine").innerText());
  const input = p.getByLabel("Message Genie");
  console.log("live", await input.inputValue());
  await p.screenshot({ path: "/tmp/karigar-voice-test.png" });
  assert.match(await input.inputValue(), /tomorrow|remind|schedule/i);
  await p.getByLabel("Send message").click();
  await p
    .getByRole("button", { name: "Approve plan" })
    .waitFor({ timeout: 60000 });
  console.log("Chat plan", await p.locator(".planCard").innerText());
} finally {
  await browser.close();
}
