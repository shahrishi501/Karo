import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const base = "http://localhost:3138";
const endpoint = base + "/api/assistant/voice";
const audio = await fetch(endpoint, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    language: "en-IN",
    text: "Tomorrow, go to the gym at seven in the morning. Then email Samkit about my application at ten.",
  }),
});
assert.equal(audio.status, 200);
const wav = Buffer.from(await audio.arrayBuffer());
assert.equal(wav.toString("ascii", 0, 4), "RIFF");
console.log("Bulbul WAV", wav.length);
const folder = await mkdtemp(join(tmpdir(), "karigar-audio-"));
const file = join(folder, "sample.wav");
await writeFile(file, wav);
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + file + "%noloop",
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(50000);
  let calls = 0;
  page.on("request", (r) => {
    if (r.url() === endpoint) calls++;
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(base + "/today");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await click("Voice input");
  await page.getByText("Listening…").waitFor();
  await page.waitForFunction(() =>
    /gym/i.test(document.querySelector("textarea")?.value || ""),
  );
  await click("Stop listening");
  const input = page.getByLabel("Message Genie");
  await input.fill(
    "Plan tomorrow. Go to the gym at seven and email Samkit at ten.",
  );
  assert.equal(calls, 0);
  const response = page.waitForResponse(
    (r) => r.url() === base + "/api/assistant",
  );
  await click("Send message");
  const res = await response;
  assert.equal(res.status(), 200);
  const plan = await res.json();
  console.log(
    "105B",
    plan.items.map((t) => [t.title, t.start, !!t.draft]),
  );
  assert.equal(plan.local, false);
  assert(plan.items.some((t) => t.draft));
  await click("Approve plan");
  await page.waitForURL("**/today?day=*");
  await click("Listen to brief");
  await page
    .getByRole("button", { name: "Stop", exact: true })
    .first()
    .waitFor();
  await click("Stop");
  assert.equal(calls, 1);
  console.log("Live dictation, planner handoff and playback passed");
} finally {
  await browser.close();
  await unlink(file);
  await rmdir(folder);
}
