// Run against a fresh local production preview only. No cookies, user data or provider credentials.
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3138";
const page = await fetch(origin + "/sign-in", { redirect: "manual" });
assert.equal(page.status, 200);
assert.equal(page.headers.get("x-powered-by"), null);
assert.equal(page.headers.get("x-frame-options"), "DENY");
assert.equal(page.headers.get("x-content-type-options"), "nosniff");
assert.match(
  page.headers.get("content-security-policy"),
  /frame-ancestors 'none'/,
);
console.log("Production headers OK");
for (const path of ["today", "chat", "profile", "memory", "onboarding"]) {
  const response = await fetch(origin + "/" + path, { redirect: "manual" });
  const html = await response.text();
  const redirected =
    response.headers.get("location")?.includes("/#features") ||
    (html.includes("NEXT_REDIRECT") && html.includes("/#features"));
  assert(redirected, path + " did not redirect to public landing");
  console.log(path, "signed-out redirect OK");
}
for (const [path, method] of [
  ["today", "GET"],
  ["templates", "GET"],
  ["memory", "GET"],
  ["google-mcp", "POST"],
  ["assistant/live", "POST"],
  ["today", "PUT"],
  ["chat", "POST"],
  ["memory", "POST"],
]) {
  const response = await fetch(origin + "/api/" + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify({ text: "test" }),
    redirect: "manual",
  });
  console.log(path, method, response.status);
  assert([401, 403].includes(response.status));
}
const result = await fetch(origin + "/api/chat");
const state = await result.json();
assert.deepEqual(state, {
  signedIn: false,
  threads: [],
  turns: [],
  automatic: false,
});
assert.match(result.headers.get("cache-control"), /no-store/);
console.log("Signed-out chat response contains no records");
