import test from "node:test";
import assert from "node:assert/strict";
import { getAccessOrderTierId, getPassOrderTierId, getTierProduct } from "../serverless/tierProduct.js";

test("₹500 checkout is offered only for SSC CHSL Tier I", () => {
  assert.equal(getPassOrderTierId("ssc-chsl-tier-1"), "ssc-chsl-tier-1");
  assert.equal(getTierProduct("ssc-chsl-tier-1")?.amountPaise, 50000);
  assert.equal(getTierProduct("ssc-chsl-tier-1")?.title, "SSC CHSL Tier I Test Series");
  assert.equal(getPassOrderTierId("ssc-chsl-tier-2"), null);
  assert.equal(getTierProduct("ssc-chsl-tier-2"), null);
});

test("historical Tier II access can still be checked against the original order", () => {
  assert.equal(getAccessOrderTierId("ssc-chsl-tier-2"), "ssc-chsl-tier-1");
  assert.equal(getAccessOrderTierId("ssc-chsl-tier-1"), "ssc-chsl-tier-1");
  assert.equal(getAccessOrderTierId("other-exam-tier-1"), null);
});
