import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
const origin = "http://localhost:3138",
  headers = { origin };
const path = origin + "/api/memory";
async function signup() {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const r = await c.request.post(origin + "/api/auth/sign-up/email", {
    headers,
    data: {
      name: "Memory Test",
      email: "karigar-" + randomUUID() + "@example.com",
      password: randomUUID(),
    },
  });
  assert.equal(r.status(), 200);
  return c;
}
const first = await signup();
const api = first.request,
  p = await first.newPage();
const agenda = async () => (await api.get(origin + "/api/today")).json();
let count = 0;
try {
  p.setDefaultTimeout(16000);
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
  });
  await p.route("**/api/assistant", (route) => {
    count++;
    return route.fulfill({
      json: {
        items: [
          { day: "2030-02-14", title: "Review notes", minutes: 30, start: 720 },
        ],
        local: false,
      },
    });
  });
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(origin + "/chat");
  await p.getByLabel("Message Genie").fill("Plan tomorrow at noon");
  await button("Send message");
  await p.getByText("Proposed schedule").waitFor();
  const url = p.url();
  assert.equal((await agenda()).tasks.length, 0);
  await p.reload();
  await button("Edit Review notes");
  await p.getByLabel("Activity").fill("Review lecture notes");
  await p.getByLabel("Minutes").fill("45");
  await button("Save changes");
  await p.screenshot({ path: "/tmp/karigar-approve.png" });
  const request = p.waitForRequest((r) => r.url().endsWith("/api/chat/plan"));
  await button("Approve plan");
  const body = (await request).postDataJSON();
  await p.waitForURL("**/today?day=2030-02-14*");
  await p.getByText("Review lecture notes", { exact: true }).first().waitFor();
  assert.ok(p.url().includes("/today?day=2030-02-14"));
  const saved = await agenda();
  assert.equal(saved.tasks.length, 1);
  assert.equal(saved.tasks[0].minutes, 45);
  assert.equal(
    (
      await api.post(origin + "/api/chat/plan", {
        headers,
        data: { ...body, revision: saved.revision },
      })
    ).status(),
    409,
  );
  await p.goto(url);
  await p.getByText("Added to schedule").waitFor();
  assert.equal(count, 1);
  console.log(
    "Single generation, draft reload, edit, approval, date redirect, replay protection and history passed",
  );
} finally {
  const db = await agenda();
  if (db.tasks.length)
    await api.put(origin + "/api/today", {
      headers,
      data: { ...db, tasks: [] },
    });
  for (const t of (await (await api.get(origin + "/api/chat")).json()).threads)
    await api.delete(origin + "/api/chat?thread=" + t.id, { headers });
  await browser.close();
}
