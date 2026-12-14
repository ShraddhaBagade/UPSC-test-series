import test from "node:test";
import assert from "node:assert/strict";
import { summarizeChslPassOffer } from "../src/lib/chslPassOffer.js";

test("checkout counts the six ready mocks and four coming soon without including mock 11", () => {
  const tests = [
    ...Array.from({ length: 11 }, (_, index) => ({
      test_type: "full", display_order: index + 1,
      access_type: index === 0 ? "free" : "paid",
      is_published: index <= 5 || index === 10,
    })),
    ...Array.from({ length: 36 }, () => ({
      test_type: "subject", access_type: "paid", is_published: true,
    })),
    { test_type: "subject", access_type: "paid", is_published: false },
  ];
  assert.deepEqual(summarizeChslPassOffer(tests), {
    freeMocksAvailable: 1,
    paidMocksAvailable: 5,
    comingSoonMockNumbers: [7, 8, 9, 10],
    paidSubjectTestsAvailable: 36,
  });
  tests[6].is_published = true;
  assert.deepEqual(summarizeChslPassOffer(tests).comingSoonMockNumbers, [8, 9, 10]);
  assert.equal(summarizeChslPassOffer(tests).paidMocksAvailable, 6);
});
