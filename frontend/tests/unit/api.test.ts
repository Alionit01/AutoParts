import assert from "node:assert/strict";
import test from "node:test";
import { getApiHealth } from "../../src/lib/api.ts";

test("checks the uncached API health endpoint", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    assert.equal(url.href, "http://backend:8000/api/v1/health");
    assert.equal(options.cache, "no-store");
    return Response.json({ status: "ok", database: "ok" });
  });

  assert.equal(await getApiHealth("http://backend:8000"), "ready");
});

test("identifies a reported database outage", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { status: "unavailable", database: "unavailable" },
      { status: 503 },
    ),
  );

  assert.equal(
    await getApiHealth("http://backend:8000"),
    "database-unavailable",
  );
});

test("handles unreachable and malformed API responses", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("connection failed");
  });

  assert.equal(await getApiHealth(), "api-unavailable");

  fetch.mock.mockImplementationOnce(async () => Response.json(null));
  assert.equal(await getApiHealth(), "api-unavailable");
});
