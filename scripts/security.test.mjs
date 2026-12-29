import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { googleRequest } from "../lib/google-policy.ts";
import { sameOrigin } from "../lib/request-policy.ts";
import config from "../next.config.mjs";
import vm from "node:vm";
import { readFileSync } from "node:fs";

test("write requests must come from the app origin", () => {
  const previous = process.env.APP_ORIGIN;
  const allowed = "https://karo.example";
  const check = (origin, site = "same-origin") =>
    sameOrigin(
      new Request(allowed + "/api/today", {
        headers: {
          host: "karo.example",
          "sec-fetch-site": site,
          ...(origin ? { origin } : {}),
        },
      }),
    );
  try {
    delete process.env.APP_ORIGIN;
    assert(check(allowed));
    for (const value of [
      undefined,
      "null",
      "http://karo.example",
      "https://other.example",
    ])
      assert(!check(value));
    assert(!check(allowed, "cross-site"));
    process.env.APP_ORIGIN = "https://demo.example";
    assert(!check(allowed));
    assert(check("https://demo.example"));
  } finally {
    if (previous === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous;
  }
});
const event = { calendarId: "primary", summary: "Demo" };
const draft = { to: ["user@example.org"], subject: "Hello", body: "Demo" };
const inputs = {
  list_calendars: {},
  list_events: {
    calendarId: "primary",
    pageSize: 10,
    orderBy: "startTime",
    startTime: new Date().toISOString(),
  },
  create_event: {
    ...event,
    startTime: "2027-01-01T12:00:00Z",
    endTime: "2027-01-01T13:00:00Z",
  },
  update_event: { ...event, eventId: "id" },
  search_threads: {
    query: "in:inbox",
    pageSize: 5,
    view: "THREAD_VIEW_SUMMARY",
  },
  create_draft: draft,
  update_draft: { ...draft, draftId: "draft" },
  get_values: { spreadsheetId: "sheet", range: "A1:F10" },
  update_values: { spreadsheetId: "sheet", range: "A10", values: [["demo"]] },
};
const accepts = (name, args) =>
  googleRequest.safeParse({ name, arguments: args }).success;
for (const [name, args] of Object.entries(inputs))
  test("Google MCP schema: " + name, () => {
    assert(accepts(name, args));
    assert(!accepts(name, { ...args, extra: true }));
  });
test("MCP only accepts supported tools and bounded actions", () => {
  assert(!accepts("send_message", draft));
  assert(
    !accepts("create_draft", {
      ...draft,
      to: [...draft.to, "other@example.org"],
    }),
  );
  assert(
    !accepts("update_values", { ...inputs.update_values, range: "A1:F10" }),
  );
  assert(
    !accepts("search_threads", { ...inputs.search_threads, pageSize: 100 }),
  );
});
test("response header defaults", async () => {
  const [rule] = await config.headers();
  const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  assert.equal(config.poweredByHeader, false);
  assert.match(headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.match(headers["Permissions-Policy"], /microphone=\(self\)/);
});
test("service worker ignores personal pages, APIs and auth requests", () => {
  const handlers = {},
    origin = "https://karo.example";
  vm.runInNewContext(
    readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"),
    {
      URL,
      location: { origin },
      self: { addEventListener: (name, fn) => (handlers[name] = fn) },
    },
  );
  for (const path of [
    "/api/auth/get-session",
    "/api/chat",
    "/api/memory",
    "/api/google-mcp",
    "/today",
    "/profile",
    "/chat",
  ]) {
    handlers.fetch({
      request: new Request(origin + path),
      respondWith: () => assert.fail("private path intercepted"),
    });
  }
});
test("ignore deployment secrets while keeping example files", () => {
  const paths = [
    ".env",
    "backend/.env",
    ".env.local",
    ".vercel/project.json",
    "backend/client_secret_demo.json",
    "credentials.json",
    "test-results/session.har",
    "backup.dump",
    "private.key",
    "backend/.env.production",
  ];
  const ignored = execFileSync(
    "git",
    [
      "check-ignore",
      "--no-index",
      ...paths,
      ".env.example",
      "backend/.env.example",
    ],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n");
  assert.deepEqual(ignored, paths);
});
