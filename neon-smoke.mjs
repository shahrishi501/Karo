import { chromium } from "playwright-core";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
const base = "http://localhost:3138";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(20000);
const email = "karigar-test-" + randomUUID() + "@example.com",
  password = randomUUID();
const button = (name) =>
  page.getByRole("button", { name, exact: true }).click();
const api = page.request;
const agenda = () => api.get(base + "/api/today");
async function credentials() {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
}
async function accountAction(label, path) {
  const res = page.waitForResponse(
    (r) =>
      r.url().includes("/api/auth/" + path) && r.request().method() === "POST",
  );
  await button(label);
  const response = await res;
  console.log(path, response.status());
  if (!response.ok())
    throw Error((await response.json()).code || "auth failed");
  await page.waitForURL(
    base +
      (path === "sign-out"
        ? "/"
        : path === "sign-up/email"
          ? "/onboarding"
          : "/today"),
  );
}
try {
  await page.goto(base);

  assert.equal((await agenda()).status(), 401);
  console.log("Guest GET /api/today 401");
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Karo Test");
  await credentials();
  await accountAction("Create account", "sign-up/email");
  await button("हिन्दी");
  await button("Continue");
  await button("Write a follow-up");
  await button("Open in Karo");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByLabel("Your request").waitFor();
  assert.equal(await page.getByLabel("Speech language").inputValue(), "hi-IN");
  assert.match(await page.getByLabel("Your request").inputValue(), /Samkit/);
  console.log("Onboarding restored language and starter");
  await button("Close");
  await page.getByText("Plan this day").waitFor();
  const initial = await (await agenda()).json();
  assert.equal(initial.revision, 0);
  const day = await page.evaluate(() => new Date().toLocaleDateString("sv-SE"));
  const task = {
    id: randomUUID(),
    title: "Neon persistence check",
    start: 540,
    minutes: 30,
    day,
  };
  const write = () =>
    api.put(base + "/api/today", { data: { ...initial, tasks: [task] } });
  assert.equal((await write()).status(), 200);
  assert.equal((await write()).status(), 409);
  console.log("Agenda insert 200, stale write 409");
  await page.reload();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/today") && r.request().method() === "PUT",
  );
  await page.getByRole("checkbox", { name: "Complete " + task.title }).click();
  assert.equal((await saved).status(), 200);
  const [row] =
    await sql`SELECT revision, tasks FROM public.karigar_agendas WHERE owner_id=${initial.owner}`;
  assert.equal(row.revision, 2);
  assert.equal(row.tasks[0].done, true);
  console.log("Postgres confirmed UI edit: revision 2, done true");
  await button("Settings");
  await accountAction("Sign out", "sign-out");
  assert.equal((await agenda()).status(), 401);
  await page.getByRole("link", { name: "Sign in" }).click();
  await credentials();
  await accountAction("Sign in", "sign-in/email");
  await page.getByRole("checkbox", { name: "Undo " + task.title }).waitFor();
  console.log("Sign-in restored saved task");
} finally {
  await browser.close();
}
