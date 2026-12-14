// The Tier I catalog presents ten full-length mocks: one free and nine paid.
// Only published tests count as available for a buyer today.
export function summarizeChslPassOffer(tests) {
  const rows = Array.isArray(tests) ? tests : [];
  const full = rows.filter((test) => test.test_type === "full" &&
    Number.isInteger(test.display_order) &&
    test.display_order >= 1 && test.display_order <= 10);

  return {
    freeMocksAvailable: full.filter((test) =>
      test.access_type === "free" && test.is_published).length,
    paidMocksAvailable: full.filter((test) =>
      test.access_type === "paid" && test.is_published).length,
    comingSoonMockNumbers: full.filter((test) =>
      test.access_type === "paid" && !test.is_published &&
      test.display_order >= 7).map((test) => test.display_order)
      .sort((a, b) => a - b),
    paidSubjectTestsAvailable: rows.filter((test) =>
      test.test_type === "subject" && test.access_type === "paid" &&
      test.is_published).length,
  };
}
