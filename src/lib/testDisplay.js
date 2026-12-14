const freeSectionNames = {
  english: "English",
  reasoning: "Reasoning",
  quant: "Quantitative Aptitude",
  ga: "General Awareness",
};

export function displayTestTitle(test) {
  if (test?.id === "chsl-full-free-1") {
    return "SSC CHSL Full-Length Mock 1";
  }

  const freeSection = test?.id?.match(/^chsl-(english|reasoning|quant|ga)-free-1$/);
  if (freeSection) {
    return `SSC CHSL ${freeSectionNames[freeSection[1]]} Test 1`;
  }

  return test?.title || "Mock test";
}
