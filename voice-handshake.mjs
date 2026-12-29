import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const url = "http://localhost:3138";
  await page
    .context()
    .addCookies(
      Array.from({ length: 4 }, (_, i) => ({
        name: "synthetic" + i,
        value: "x".repeat(3000),
        url,
      })),
    );
  await page.goto(url + "/chat");
  const code = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const socket = new WebSocket("ws://localhost:8000/live-voice");
        socket.onopen = () => socket.send("invalid-test-ticket");
        socket.onclose = (e) => resolve(e.code);
        setTimeout(() => resolve(0), 5000);
      }),
  );
  console.log("12 KB synthetic cookie handshake, close code", code);
  assert.equal(
    code,
    1008,
    "Expected the ticket validator to reject the invalid ticket after a successful upgrade",
  );
} finally {
  await browser.close();
}
