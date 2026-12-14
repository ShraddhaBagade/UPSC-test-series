import test from "node:test";
import assert from "node:assert/strict";
import { paymentReturnOrigin } from "../serverless/paymentReturnOrigin.js";

const canonical = "https://upsc-test-series-git-wip-exam-e92e9d-shraddha-bagade-s-projects.vercel.app";
const preview = "https://upsc-test-series-40kxm8dbp-shraddha-bagade-s-projects.vercel.app";

test("return to the Preview host that started checkout", () => {
  assert.equal(paymentReturnOrigin({
    headers: { origin: preview, host: new URL(preview).host },
  }, canonical), preview);
});

test("return to the canonical host when it started checkout", () => {
  assert.equal(paymentReturnOrigin({
    headers: { origin: canonical, host: new URL(canonical).host },
  }, canonical), canonical);
});

test("reject an unrelated origin or malformed origin", () => {
  for (const origin of [
    "https://attacker.example",
    "https://upsc-test-series-40kxm8dbp-another-team.vercel.app",
    "http://upsc-test-series-40kxm8dbp-shraddha-bagade-s-projects.vercel.app",
    `${preview}/path`,
    `${preview}@attacker.example`,
    "not a URL",
  ]) {
    assert.equal(paymentReturnOrigin({
      headers: { origin, host: new URL(preview).host },
    }, canonical), canonical);
  }
  assert.equal(paymentReturnOrigin({ headers: { host: new URL(preview).host } }, canonical), canonical);
  const otherTeam = "https://upsc-test-series-deploy-another-team.vercel.app";
  assert.equal(paymentReturnOrigin({
    headers: { origin: otherTeam, host: new URL(otherTeam).host },
  }, canonical), canonical);
  assert.equal(paymentReturnOrigin({
    headers: { origin: preview, host: new URL(canonical).host },
  }, canonical), canonical);
});

test("a production domain does not allow a Preview return", () => {
  assert.equal(paymentReturnOrigin({
    headers: { origin: preview, host: new URL(preview).host },
  }, "https://exambyte.example"), "https://exambyte.example");
});

test("the ExamByte apex and www domains return to the one that started checkout", () => {
  for (const origin of ["https://exambyte.co.in", "https://www.exambyte.co.in"]) {
    assert.equal(paymentReturnOrigin({
      headers: { origin, host: new URL(origin).host },
    }, "https://www.exambyte.co.in"), origin);
  }
  const other = "https://checkout.exambyte.co.in";
  assert.equal(paymentReturnOrigin({
    headers: { origin: other, host: new URL(other).host },
  }, "https://www.exambyte.co.in"), "https://www.exambyte.co.in");
});
