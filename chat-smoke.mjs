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
const api = first.request;
const list = async () => {
  const res = await api.get(path);
  assert.equal(res.status(), 200);
  return res.json();
};
const chat = origin + "/api/chat";
try {
  const p = await first.newPage();
  p.setDefaultTimeout(15000);
  const nav = (name) =>
    p.getByRole("navigation", { name: "Main" }).getByText(name).click();
  const snap = (name) =>
    p.screenshot({ path: "/tmp/karigar-" + name + ".png" });
  const send = async (text) => {
    await p.getByLabel("Message Genie").fill(text);
    const wait = p.waitForResponse(
      (r) => r.url() === chat && r.request().method() === "POST",
      { timeout: 55000 },
    );
    await p.getByLabel("Send message").click();
    const r = await wait;
    assert.equal(r.status(), 200);
    return r.json();
  };
  await p.goto(origin + "/today");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.getByText("Ask Genie anything…").first().waitFor();
  await snap("home");
  await nav("Chat");
  assert.ok((await send("What's my GitHub link?")).answer.pending);
  const url = "https://github.com/karigar-example";
  const saved = await send(url);
  assert.equal(saved.matches[0].value, url);
  console.log("Follow-up saved");
  await p.getByLabel("New chat").click();
  const found = await send("Show my GitHub");
  assert.notEqual(saved.thread, found.thread);
  assert.equal(found.matches[0].value, url);
  await p.reload();
  await p.getByLabel("Copy GitHub").waitFor();
  await snap("chat");
  await p.getByLabel("Chat history").click();
  await p.getByText("What's my GitHub link?", { exact: false }).first().click();
  await p.getByText("Undo save").click();
  await p.getByText("Undo save").waitFor({ state: "hidden" });
  assert.equal((await list()).length, 0);
  console.log("Recall, history, undo passed");
  await nav("Profile");
  const sw = p.getByLabel("Automatic memory");
  await sw.click();
  await p.waitForFunction(
    () =>
      document
        .querySelector('[aria-label="Automatic memory"]')
        ?.getAttribute("aria-checked") === "false",
  );
  await snap("profile");
  await nav("Chat");
  await send("I live in Mumbai");
  assert.equal((await list()).length, 0);
  console.log("Opt out passed");
  assert.ok((await send("Suggest one quick way to focus")).answer.reply);
  console.log("Conversation passed");
} finally {
  for (const t of (await (await api.get(chat)).json()).threads)
    await api.delete(chat + "?thread=" + t.id, { headers });
  for (const m of await list())
    await api.delete(path + "/" + m.id, { headers });
  await browser.close();
}
