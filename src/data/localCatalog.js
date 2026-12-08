// Local layout data mirrors the single listed Preview exam.
export const LOCAL_CATALOG = {
  exams: [{ id: "ssc-chsl", name: "SSC CHSL", category: "SSC" }],
  // Local design preview only. Live prices always come from the server.
  chslPass: { pricePaise: 50000 },
  tiers: [
    {
      id: "ssc-chsl-tier-1",
      exam_id: "ssc-chsl",
      name: "Tier I",
      display_order: 1,
    },
  ],
};
