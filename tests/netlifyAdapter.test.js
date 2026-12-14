import assert from "node:assert/strict";
import { test } from "node:test";
import { invokeVercelHandler } from "../serverless/netlifyAdapter.js";

test("passes JSON body, method, headers, and repeated query parameters", async () => {
  const response = await invokeVercelHandler(async (req, res) => {
    assert.equal(req.method, "POST");
    assert.equal(req.headers.authorization, "Bearer example");
    assert.deepEqual(req.query.tierId, ["one", "two"]);
    assert.deepEqual(req.body, { testId: "chsl-full-free-1" });
    res.setHeader("Cache-Control", "private, no-store");
    res.status(201).json({ ok: true });
  }, new Request("https://preview.example/api/start-free-test?tierId=one&tierId=two", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer example" },
    body: JSON.stringify({ testId: "chsl-full-free-1" }),
  }));
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { ok: true });
});

test("preserves the original Cashfree body bytes for signature checking", async () => {
  const raw = '{ "data": {"order": {"order_id":"123"}} }\n';
  const response = await invokeVercelHandler(async (req, res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    assert.equal(Buffer.concat(parts).toString("utf8"), raw);
    assert.equal(req.headers["x-webhook-signature"], "signature");
    assert.equal(req.body, undefined);
    res.status(200).json({ received: true });
  }, new Request("https://preview.example/api/cashfree-webhook", {
    method: "POST",
    headers: { "X-Webhook-Signature": "signature" },
    body: raw,
  }), { webhook: true });
  assert.equal(response.status, 200);
});

test("rejects malformed JSON and oversized webhooks before invoking a handler", async () => {
  const handler = () => { throw new Error("Handler should not run"); };
  const badJson = await invokeVercelHandler(handler,
    new Request("https://preview.example/api/start-free-test", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops",
    }));
  assert.equal(badJson.status, 400);

  const tooLarge = await invokeVercelHandler(handler,
    new Request("https://preview.example/api/cashfree-webhook", {
      method: "POST", body: "x".repeat(65 * 1024),
    }), { webhook: true });
  assert.equal(tooLarge.status, 413);
});

test("passes only platform deployment metadata to checkout handlers", async () => {
  const response = await invokeVercelHandler(async (req, res) => {
    assert.deepEqual(req.netlifyDeployment, {
      context: "deploy-preview", published: false,
    });
    res.status(200).json({ ok: true });
  }, new Request("https://example.netlify.app/api/tier-access", {
    headers: { "X-Netlify-Context": "production" },
  }), { deployment: { context: "deploy-preview", published: false } });
  assert.equal(response.status, 200);
});
