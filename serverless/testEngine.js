import { HttpError } from "./examByteServer.js";
import { getAccessOrderTierId } from "./tierProduct.js";

export const TEST_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function requireTestId(value) {
  if (typeof value !== "string" || value.length > 80 || !TEST_ID.test(value)) {
    throw new HttpError(400, "Invalid test ID.");
  }
  return value;
}

export function requireAttemptId(value) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new HttpError(400, "Invalid test attempt.");
  }
  return value;
}

export async function requireTierAccess(supabase, test, userId) {
  if (test.access_type === "free") return;
  if (test.access_type !== "paid" || !test.tier_id) {
    throw new HttpError(503, "Test access is not configured.");
  }
  const orderTierId = getAccessOrderTierId(test.tier_id);
  if (!orderTierId) throw new HttpError(503, "Test access is not configured.");

  let orderQuery = supabase
    .from("exambyte_tier_orders")
    .select("id")
    .eq("user_id", userId)
    .eq("tier_id", orderTierId)
    .eq("status", "paid");
  if (test.tier_id === "ssc-chsl-tier-2") {
    orderQuery = orderQuery.eq("access_scope", "tier_1_and_2");
  }
  const { data, error } = await orderQuery
    .limit(1)
    .maybeSingle();

  if (error) throw new HttpError(500, "Could not verify your test access.");
  if (!data) throw new HttpError(403, "Purchase this exam tier to open its paid tests.");
}

export async function loadTestDefinition(supabase, testId, { allowUnpublished = false } = {}) {
  const { data: test, error: testError } = await supabase
    .from("exambyte_tests")
    .select("id,title,exam,tier_id,test_type,subject,duration_minutes,expected_question_count,access_type,marks_per_correct,deduction_per_wrong,is_published")
    .eq("id", testId)
    .maybeSingle();

  if (testError) throw new HttpError(500, "Could not load this test.");
  if (!test || (!test.is_published && !allowUnpublished)) {
    throw new HttpError(404, "This test is not available yet.");
  }
  if (!test.tier_id || !["full", "subject"].includes(test.test_type)) {
    throw new HttpError(503, "Test rules are not configured.");
  }

  const { data: rules, error: rulesError } = await supabase
    .from("exambyte_tier_sections")
    .select("section_name,display_order,question_count,time_limit_minutes")
    .eq("tier_id", test.tier_id)
    .order("display_order");

  if (rulesError || !rules?.length || rules.some((rule, index) =>
    rule.display_order !== index + 1 ||
    typeof rule.section_name !== "string" || !rule.section_name.trim() ||
    !Number.isInteger(rule.question_count) || rule.question_count < 1 ||
    !Number.isInteger(rule.time_limit_minutes) || rule.time_limit_minutes < 1
  )) {
    throw new HttpError(503, "Test sections are not configured correctly.");
  }

  const sections = test.test_type === "full"
    ? rules
    : rules.filter((rule) => rule.section_name === test.subject);
  const count = Number(test.expected_question_count);
  const marks = Number(test.marks_per_correct);
  const deduction = Number(test.deduction_per_wrong);
  if (
    !sections.length || (test.test_type === "subject" && sections.length !== 1) ||
    !Number.isInteger(count) || count < 1 ||
    sections.reduce((sum, rule) => sum + rule.question_count, 0) !== count ||
    sections.reduce((sum, rule) => sum + rule.time_limit_minutes, 0) !== test.duration_minutes ||
    !Number.isFinite(marks) || marks <= 0 ||
    !Number.isFinite(deduction) || deduction < 0
  ) {
    throw new HttpError(503, "Test configuration is incomplete.");
  }

  const { data: questions, error: questionsError } = await supabase
    .from("exambyte_test_questions")
    .select("id,question_number,section,question_text,option_a,option_b,option_c,option_d,correct_option,explanation")
    .eq("test_id", testId)
    .order("question_number", { ascending: true });

  if (questionsError || !questions) throw new HttpError(500, "Could not load questions.");
  const expectedSections = sections.flatMap((rule) => Array(rule.question_count).fill(rule.section_name));
  if (questions.length !== count || questions.some((question, index) =>
    question.question_number !== index + 1 ||
    question.section !== expectedSections[index] ||
    ![question.question_text, question.option_a, question.option_b, question.option_c,
      question.option_d, question.explanation].every((value) => typeof value === "string" && value.trim()) ||
    !["A", "B", "C", "D"].includes(question.correct_option)
  )) {
    throw new HttpError(503, "This test has not passed its question check.");
  }

  return { test, sections, questions, marks, deduction };
}

export function publicQuestion(question) {
  return {
    id: question.id,
    section: question.section,
    prompt: question.question_text,
    options: [question.option_a, question.option_b, question.option_c, question.option_d],
  };
}

export function calculateResult(definition, answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    throw new HttpError(503, "Saved answers are invalid.");
  }
  const { test, sections: sectionRules, questions, marks, deduction } = definition;
  const questionIds = new Set(questions.map((question) => question.id));
  if (Object.entries(answers).some(([id, choice]) =>
    !questionIds.has(id) || !Number.isInteger(choice) || choice < 0 || choice > 3
  )) throw new HttpError(503, "Saved answers are invalid.");

  const sections = sectionRules.map((rule) => ({
    section: rule.section_name,
    total: rule.question_count,
    correct: 0, incorrect: 0, unanswered: 0,
    score: 0, maximumScore: rule.question_count * marks,
  }));
  const bySection = new Map(sections.map((section) => [section.section, section]));
  const review = questions.map((question) => {
    const correctIndex = "ABCD".indexOf(question.correct_option);
    const selectedIndex = answers[question.id];
    const section = bySection.get(question.section);
    const status = selectedIndex === undefined ? "unanswered"
      : selectedIndex === correctIndex ? "correct" : "incorrect";
    section[status] += 1;
    return {
      ...publicQuestion(question),
      questionNumber: question.question_number,
      selectedIndex: selectedIndex ?? null,
      correctIndex,
      status,
      explanation: question.explanation,
    };
  });
  for (const section of sections) {
    section.attempted = section.correct + section.incorrect;
    section.accuracy = section.attempted
      ? Number((section.correct / section.attempted * 100).toFixed(2)) : 0;
    section.score = Number((section.correct * marks - section.incorrect * deduction).toFixed(2));
  }
  const sum = (field) => sections.reduce((total, section) => total + section[field], 0);
  const attempted = sum("attempted");
  return {
    testId: test.id,
    title: test.title,
    score: Number(sum("score").toFixed(2)),
    maximumScore: questions.length * marks,
    total: questions.length,
    attempted,
    accuracy: attempted ? Number((sum("correct") / attempted * 100).toFixed(2)) : 0,
    correct: sum("correct"), incorrect: sum("incorrect"), unanswered: sum("unanswered"),
    sections,
    review,
  };
}
