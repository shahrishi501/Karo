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
try {
  const second = await signup();
  const page = await first.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (err) => console.log(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url().split("?")[0], r.status());
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.setContent("<p>Skills: Python and TypeScript</p>");
  const pdf = await page.pdf();
  await page.goto(origin + "/memory");
  await button("GitHub");
  const value = "https://github.com/karigar-example";
  await page.getByLabel("URL", { exact: true }).fill(value);
  await button("Save memory");
  await page.getByText(value, { exact: true }).waitFor();
  await button("Résumé");
  await page.locator('input[type="file"]').setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await button("Save memory");
  await page.getByLabel("Download Résumé").waitFor();
  await page.screenshot({ path: "/tmp/karigar-memory.png" });
  const entries = await list();
  const file = entries.find((e) => e.kind === "pdf");
  assert(file.searchable);
  assert.deepEqual(await (await api.get(path + "/" + file.id)).body(), pdf);
  console.log("PDF extracted and downloaded unchanged");
  const other = second.request;
  assert.deepEqual(await (await other.get(path)).json(), []);
  assert.equal((await other.get(path + "/" + file.id)).status(), 404);
  assert.equal(
    (await other.delete(path + "/" + file.id, { headers })).status(),
    404,
  );
  assert.equal(
    (
      await other.post(path, {
        headers,
        multipart: { id: file.id, label: "Other", kind: "text", value: "test" },
      })
    ).status(),
    404,
  );
  assert.deepEqual(
    (
      await (
        await other.post(path + "/ask", {
          headers,
          data: { question: "show my resume" },
        })
      ).json()
    ).matches,
    [],
  );
  console.log(
    "Second account cannot list, retrieve, change or delete another account’s memory",
  );
  const ask = async (question) =>
    await (
      await api.post(path + "/ask", { headers, data: { question } })
    ).json();
  assert.match(
    (await ask("What skills are on my CV?")).matches[0].excerpt,
    /Python/,
  );
  assert.equal(await ask("Update my GitHub tomorrow"), null);
  await first.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin,
  });
  await page.goto(origin + "/today");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByText("Chat")
    .click();
  await page.getByLabel("Message Genie").fill("What's my GitHub link?");
  await button("Send message");
  await button("Copy GitHub");
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    value,
  );
  console.log(
    "Assistant copied saved GitHub URL, CV search and planning routing passed",
  );
} finally {
  for (const row of await list())
    await api.delete(path + "/" + row.id, { headers });
  assert.equal((await list()).length, 0);
  await browser.close();
}
