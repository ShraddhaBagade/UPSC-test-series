import test from "node:test";
import assert from "node:assert/strict";
import { isTierCheckoutEnabledForUser } from "../serverless/tierProduct.js";

const owner = "11c51187-46a2-4084-b7e2-8e4ef1e5f69a";
const student = "11111111-2222-4333-8444-555555555555";
const names = [
  "CASHFREE_ENVIRONMENT",
  "EXAMBYTE_TIER_CHECKOUT_ENABLED",
  "EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED",
  "EXAMBYTE_TIER_TEST_USER_ID",
  "VERCEL_ENV",
];

function withSettings(settings, callback) {
  const old = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) {
      if (settings[name] === undefined) delete process.env[name];
      else process.env[name] = settings[name];
    }
    callback();
  } finally {
    for (const name of names) {
      if (old[name] === undefined) delete process.env[name];
      else process.env[name] = old[name];
    }
  }
}

test("checkout is closed without the master switch", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED: "true",
  }, () => assert.equal(isTierCheckoutEnabledForUser(student), false));
});

test("sandbox never opens public checkout", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "sandbox",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_TEST_USER_ID: owner,
  }, () => {
    assert.equal(isTierCheckoutEnabledForUser(owner), true);
    assert.equal(isTierCheckoutEnabledForUser(student), false);
  });
});

test("production can be tested privately before public checkout is enabled", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_TEST_USER_ID: owner,
  }, () => {
    assert.equal(isTierCheckoutEnabledForUser(owner), true);
    assert.equal(isTierCheckoutEnabledForUser(student), false);
  });
});

test("production public checkout requires both switches and a signed-in user ID", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED: "true",
    VERCEL_ENV: "production",
  }, () => {
    assert.equal(isTierCheckoutEnabledForUser(student), true);
    assert.equal(isTierCheckoutEnabledForUser(""), false);
    assert.equal(isTierCheckoutEnabledForUser("not-an-account"), false);
  });
});

test("a Preview deployment cannot open public checkout", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED: "true",
    VERCEL_ENV: "preview",
  }, () => assert.equal(isTierCheckoutEnabledForUser(student), false));
});

test("Netlify public checkout requires a published production deploy", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED: "true",
    // Even a copied Vercel variable cannot open checkout in a Netlify preview.
    VERCEL_ENV: "production",
  }, () => {
    assert.equal(isTierCheckoutEnabledForUser(student, {
      context: "production", published: true,
    }), true);
    for (const deployment of [
      { context: "deploy-preview", published: false },
      { context: "production", published: false },
      { context: "branch-deploy", published: true },
      {},
    ]) assert.equal(isTierCheckoutEnabledForUser(student, deployment), false);
  });
});

test("Netlify keeps private checkout available to the designated test account", () => {
  withSettings({
    CASHFREE_ENVIRONMENT: "production",
    EXAMBYTE_TIER_CHECKOUT_ENABLED: "true",
    EXAMBYTE_TIER_TEST_USER_ID: owner,
  }, () => {
    const deployment = { context: "production", published: true };
    assert.equal(isTierCheckoutEnabledForUser(owner, deployment), true);
    assert.equal(isTierCheckoutEnabledForUser(student, deployment), false);
  });
});
