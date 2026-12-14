import assert from "node:assert/strict";
import test from "node:test";
import { authCodeErrorMessage } from "../src/lib/authCodeError.js";

test("shows the wait Supabase supplies for an email cooldown", () => {
  assert.match(authCodeErrorMessage({ code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds." }), /42 seconds/);
});

test("explains the shared hourly sending limit separately from a student's limit", () => {
  assert.match(authCodeErrorMessage({ code: "over_email_send_rate_limit", message: "email rate limit exceeded" }), /shared limit of 30 authentication emails per hour/);
  assert.doesNotMatch(authCodeErrorMessage({ code: "over_email_send_rate_limit", message: "too many emails" }), /shared limit/);
});

test("does not label other failures as a missing account", () => {
  for (const error of [{ code: "over_request_rate_limit", status: 429 }, { status: 500 }, { code: "email_address_not_authorized" }]) {
    assert.doesNotMatch(authCodeErrorMessage(error), /find an account/);
  }
});
