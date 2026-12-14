import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { authFetch } from "../lib/authFetch";
import { useAuth } from "../lib/AuthContext";
import { displayTestTitle } from "../lib/testDisplay";
import Header from "../components/Header";
import Footer from "../components/Footer";

const SECTIONS = [
  "English",
  "Reasoning",
  "Quantitative Aptitude",
  "General Awareness",
];

function parsePreviewCsv(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      if (field !== "") throw new Error("Invalid CSV quoting.");
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (quoted) throw new Error("The CSV has an unfinished quoted field.");
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const headers = [
    "id",
    "question_number",
    "section",
    "question_text",
    "option_a",
    "option_b",
    "option_c",
    "option_d",
  ];
  if (rows.shift()?.join(",") !== headers.join(","))
    throw new Error(
      "Export the eight requested columns in the specified order.",
    );
  if (rows.length !== 100)
    throw new Error("The CSV must contain exactly 100 questions.");
  const ids = new Set();
  return rows.map((values, index) => {
    const [id, number, section, prompt, ...options] = values;
    if (
      values.length !== 8 ||
      !/^[0-9a-f-]{36}$/i.test(id) ||
      ids.has(id) ||
      Number(number) !== index + 1 ||
      section !== SECTIONS[Math.floor(index / 25)] ||
      !prompt?.trim() ||
      options.some((option) => !option?.trim())
    )
      throw new Error(
        `Question row ${index + 1} is incomplete or out of order.`,
      );
    ids.add(id);
    return { id, section, prompt, options };
  });
}

function readProgress(key, test) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (
      saved?.testId !== test.id ||
      (test.id !== "preview" && !saved.attemptId) ||
      !Number.isFinite(saved.startedAt) ||
      !Number.isFinite(saved.endAt)
    )
      return null;
    return {
      ...saved,
      answers:
        saved.answers && typeof saved.answers === "object" ? saved.answers : {},
      visited:
        saved.visited && typeof saved.visited === "object" ? saved.visited : {},
      reviewed:
        saved.reviewed && typeof saved.reviewed === "object"
          ? saved.reviewed
          : {},
    };
  } catch {
    return null;
  }
}

function splitQuestionPrompt(prompt, section) {
  if (section !== "English" || !prompt.includes("\n\n"))
    return { passage: "", question: prompt };
  const parts = prompt.split("\n\n");
  return { passage: parts.slice(0, -1).join("\n\n"), question: parts.at(-1) };
}

function QuestionPalette({
  test,
  progress,
  current,
  sectionStart,
  sectionEnd,
  onSelect,
}) {
  return (
    <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
      {test.questions.slice(sectionStart, sectionEnd).map((q, offset) => {
        const index = sectionStart + offset;
        const answered = Number.isInteger(progress.answers[q.id]);
        const reviewed = Boolean(progress.reviewed?.[q.id]);
        const visited = Boolean(progress.visited?.[q.id]);
        const status = reviewed
          ? answered
            ? "answered and marked for review"
            : "marked for review"
          : answered
            ? "answered"
            : visited
              ? "not answered"
              : "not visited";
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => onSelect(index)}
            aria-label={`Question ${index + 1}, ${status}`}
            aria-current={index === current ? "step" : undefined}
            className={`relative min-h-10 border text-sm font-bold transition ${reviewed ? "rounded-full border-[#6f42c1] bg-[#6f42c1] text-white" : answered ? "border-[#5cb85c] bg-[#5cb85c] text-white" : visited ? "border-[#d9534f] bg-[#d9534f] text-white" : "rounded-[2px] border-[#ccc] bg-[#e4e4e4] text-[#333]"} ${index === current ? "outline outline-2 outline-offset-2 outline-[#337ab7]" : ""}`}
            style={{
              clipPath:
                reviewed || (!answered && !visited)
                  ? undefined
                  : answered
                    ? "polygon(50% 0, 100% 25%, 100% 100%, 0 100%, 0 25%)"
                    : "polygon(0 0, 100% 0, 100% 75%, 50% 100%, 0 75%)",
            }}>
            {offset + 1}
            {reviewed && answered && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border border-white bg-[#5cb85c]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function PaletteLegend() {
  return (
    <div className="grid grid-cols-2 gap-2 border-b border-[#ccc] bg-[#f5f5f5] p-3 text-xs text-[#333]">
      <span className="flex items-center gap-1.5">
        <i className="h-4 w-4 rounded-[2px] border border-[#ccc] bg-[#e4e4e4]" />
        Not visited
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-4 w-4 bg-[#d9534f]" />
        Not answered
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-4 w-4 bg-[#5cb85c]" />
        Answered
      </span>
      <span className="flex items-center gap-1.5">
        <i className="h-4 w-4 rounded-full bg-[#6f42c1]" />
        Review
      </span>
      <span className="col-span-2 flex items-center gap-1.5">
        <i className="relative h-4 w-4 rounded-full bg-[#6f42c1] after:absolute after:bottom-0 after:right-0 after:h-1.5 after:w-1.5 after:rounded-full after:bg-[#5cb85c]" />
        Answered & marked
      </span>
    </div>
  );
}

export default function FreeTestAttempt() {
  const { id } = useParams();
  const { user } = useAuth();
  const storageKey = `exambyte-free-test:${user?.id ?? "local-preview"}:${id}`;
  const previewFast = false;
  const sectionMs = previewFast ? 15_000 : 15 * 60_000;
  const [test, setTest] = useState(null);
  const [progress, setProgress] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [preExamStep, setPreExamStep] = useState("login");
  const [candidateName, setCandidateName] = useState("");
  const [declared, setDeclared] = useState(false);
  const [examModal, setExamModal] = useState("");
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [sectionLoadError, setSectionLoadError] = useState("");
  const [sectionRetry, setSectionRetry] = useState(0);
  const [resumedAttempt, setResumedAttempt] = useState(false);
  const autoTried = useRef(false);
  const savingRef = useRef(false);
  const mobilePalette = useRef(null);

  async function loadPreviewFile(event) {
    const file = event.target.files?.[0];
    if (!file || id !== "preview" || !import.meta.env.DEV) return;
    try {
      const questions = parsePreviewCsv(await file.text());
      setTest((previous) => ({
        ...previous,
        title: "SSC CHSL Free Full-Length Mock · Local Question Preview",
        questions,
      }));
      setProgress(null);
      setPreviewLoaded(true);
      setPreviewError("");
      setPreExamStep("login");
    } catch (error) {
      setPreviewError(error.message || "Could not read the CSV.");
    }
  }

  useEffect(() => {
    let active = true;
    setTest(null);
    setProgress(null);
    setLoadError("");
    setCurrent(0);
    setLoading(true);
    setPreExamStep("login");
    setPreviewLoaded(false);
    setPreviewError("");
    autoTried.current = false;
    setSectionLoadError("");
    setResumedAttempt(false);
    if (id === "preview") {
      if (id === "preview" && !import.meta.env.DEV) {
        setLoadError("The local layout preview is not available here.");
        setLoading(false);
        return () => {
          active = false;
        };
      }
      setTest({
        id: "preview",
        title: "SSC CHSL Full-Length Mock — Layout Preview",
        exam: "SSC CHSL",
        durationMinutes: 60,
        marksPerCorrect: 2,
        deductionPerWrong: 0.5,
        questions: Array.from({ length: 100 }, (_, index) => ({
          id: `preview-${index + 1}`,
          section: SECTIONS[Math.floor(index / 25)],
          prompt:
            index === 0
              ? "Choose the correctly spelt word. (Sample question for layout preview)"
              : `Sample question ${index + 1} — layout preview only.`,
          options: [
            "Sample option A",
            "Sample option B",
            "Sample option C",
            "Sample option D",
          ],
        })),
      });
      setLoading(false);
      return () => {
        active = false;
      };
    }
    (async () => {
      try {
        const response = await authFetch(
          `/api/test?action=free-test&id=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Test unavailable.");
        }

        const loaded = { ...data.test, questions: data.questions };
        const saved = readProgress(storageKey, loaded);
        let restored = null;

        // Ask the server even when this browser has no saved attempt ID.
        const resumeResponse = await authFetch(
          "/api/test?action=resume-free-test",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ testId: loaded.id }),
          },
        );

        // 404 means this student has not started this test.
        if (resumeResponse.status !== 404) {
          const resumed = await resumeResponse.json();

          if (
            !resumeResponse.ok ||
            resumed.testId !== loaded.id ||
            typeof resumed.attemptId !== "string"
          ) {
            throw new Error(
              resumed.error || "Could not restore your saved attempt.",
            );
          }

          const startedAt = Date.parse(resumed.startedAt);
          const endAt = Date.parse(resumed.expiresAt);
          const submittedAt = resumed.submittedAt
            ? Date.parse(resumed.submittedAt)
            : null;

          if (
            !Number.isFinite(startedAt) ||
            !Number.isFinite(endAt) ||
            (resumed.submittedAt && !Number.isFinite(submittedAt))
          ) {
            throw new Error("The saved attempt has invalid timing.");
          }

          let result = null;

          if (submittedAt) {
            const resultResponse = await authFetch(
              "/api/test?action=submit-free-test",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ attemptId: resumed.attemptId }),
              },
            );
            const resultData = await resultResponse.json();

            if (!resultResponse.ok) {
              throw new Error(
                resultData.error || "Could not restore your test result.",
              );
            }

            result = resultData;
          }

          restored = {
            ...(saved || {}),
            testId: loaded.id,
            attemptId: resumed.attemptId,
            candidateName: saved?.candidateName || "Student",
            startedAt,
            endAt,
            submittedAt,
            answers: resumed.answers || {},
            visited: resumed.visited || {},
            reviewed: resumed.reviewed || {},
            result,
          };
        }

        if (!active) return;

        setNow(Date.now());
        setTest(loaded);
        setProgress(restored);
        setResumedAttempt(Boolean(restored && !restored.submittedAt));
        if (restored?.result) setShowAnalysis(true);
      } catch (error) {
        if (active) {
          setTest(null);
          setProgress(null);
          setLoadError(error.message || "Test unavailable.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, storageKey]);

  useEffect(() => {
    if (!progress || progress.submittedAt) return undefined;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [progress]);

  useEffect(() => {
    if (test?.id !== id || progress?.testId !== id) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
    } catch {
      /* Storage may be unavailable. */
    }
  }, [id, progress, storageKey, test]);

  async function start() {
    if (!test || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      let attemptId = null;
      let startedAt = Date.now();
      let endAt =
        startedAt + (previewFast ? 60_000 : test.durationMinutes * 60_000);
      if (test.id !== "preview") {
        const response = await authFetch("/api/test?action=start-free-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ testId: test.id }),
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Could not start test.");
        attemptId = data.attemptId;
        startedAt = Date.parse(data.startedAt);
        endAt = Date.parse(data.expiresAt);
        if (
          !attemptId ||
          !Number.isFinite(startedAt) ||
          !Number.isFinite(endAt)
        )
          throw new Error("Invalid attempt timing from server.");
      }
      autoTried.current = false;
      setShowAnalysis(false);
      setNow(Date.now());
      setCurrent(0);
      setProgress({
        testId: test.id,
        attemptId,
        candidateName: candidateName.trim() || "Student",
        answers: {},
        visited: {},
        reviewed: {},
        startedAt,
        endAt,
        submittedAt: null,
      });
      setResumedAttempt(false);
    } catch (error) {
      setSubmitError(error.message || "Could not start test.");
    } finally {
      setStarting(false);
    }
  }

  const submit = useCallback(async () => {
    if (
      !test ||
      test.id === "preview" ||
      !progress?.attemptId ||
      progress.submittedAt ||
      submitting
    )
      return;
    setConfirmSubmit(false);
    setSubmitError("");
    setSubmitting(true);
    try {
      const response = await authFetch("/api/test?action=submit-free-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: progress.attemptId }),
      });
      const result = await response.json();
      if (!response.ok) {
        const failure = new Error(result.error || "Submission failed.");
        failure.status = response.status;
        throw failure;
      }
      setProgress((previous) => ({
        ...previous,
        result,
        submittedAt: Date.now(),
      }));
      setShowAnalysis(true);
    } catch (error) {
      // The browser clock can be slightly ahead of the database clock.
      // Try again on the next timer tick after a not-yet-expired response.
      if (error.status === 409) autoTried.current = false;
      setSubmitError(error.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }, [test, progress, submitting]);

  useEffect(() => {
    if (
      !test ||
      !progress ||
      progress.submittedAt ||
      now < progress.endAt ||
      autoTried.current
    )
      return;
    autoTried.current = true;
    if (test.id === "preview") {
      setProgress((previous) => ({ ...previous, submittedAt: Date.now() }));
      return;
    }
    void submit();
  }, [now, progress, test, submit]);

  const finished = Boolean(progress?.submittedAt);
  const remaining = progress
    ? Math.max(0, Math.ceil((progress.endAt - now) / 1000))
    : 0;
  const isFullMock = test?.type === "full" || test?.id === "preview";

  // Real tests receive these rules from /api/test?action=free-test.
  // The local preview keeps its own sample timing.
  const sectionRules = Array.isArray(test?.sections)
    ? test.sections
    : test?.id === "preview"
      ? SECTIONS.map((name) => ({
          name,
          questionCount: 25,
          timeLimitMinutes: sectionMs / 60_000,
        }))
      : [];

  let questionCursor = 0;
  let timeCursorMs = 0;

  const sectionWindows = sectionRules.map((rule) => {
    const start = questionCursor;
    const end = start + rule.questionCount;
    const endsAtMs = timeCursorMs + rule.timeLimitMinutes * 60_000;

    questionCursor = end;
    timeCursorMs = endsAtMs;

    return { name: rule.name, start, end, endsAtMs };
  });

  const elapsedMs = progress ? Math.max(0, now - progress.startedAt) : 0;
  const nextSectionIndex = sectionWindows.findIndex(
    (section) => elapsedMs < section.endsAtMs,
  );
  const activeSectionIndex =
    nextSectionIndex === -1
      ? Math.max(0, sectionWindows.length - 1)
      : nextSectionIndex;

  const activeSection = sectionWindows[activeSectionIndex];
  const sectionStart = activeSection?.start ?? 0;
  const sectionEnd = activeSection?.end ?? test?.questions.length ?? 0;
  const sectionEndAt =
    progress && activeSection
      ? Math.min(progress.endAt, progress.startedAt + activeSection.endsAtMs)
      : 0;
  const sectionRemaining = progress
    ? Math.max(0, Math.ceil((sectionEndAt - now) / 1000))
    : 0;
  const activeSectionName =
    activeSection?.name ?? test?.questions[sectionStart]?.section ?? "";
  const activeQuestionReady =
    current >= sectionStart &&
    current < sectionEnd &&
    Boolean(test?.questions[current]?.prompt);

  useEffect(() => {
    if (
      !test ||
      test.id === "preview" ||
      !progress?.attemptId ||
      progress.submittedAt ||
      Date.now() >= progress.endAt ||
      !activeSection ||
      test.questions[sectionStart]?.prompt
    )
      return undefined;

    let active = true;
    setSectionLoadError("");
    (async () => {
      try {
        const response = await authFetch(
          "/api/test?action=active-free-section",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ attemptId: progress.attemptId }),
          },
        );
        const data = await response.json();
        if (
          !response.ok ||
          data.sectionIndex !== activeSectionIndex ||
          !Array.isArray(data.questions) ||
          data.questions.length !== sectionEnd - sectionStart ||
          data.questions.some(
            (question, offset) =>
              question.questionNumber !== sectionStart + offset + 1 ||
              question.id !== test.questions[sectionStart + offset]?.id ||
              question.section !== activeSection.name ||
              !question.prompt ||
              question.options?.length !== 4,
          )
        ) {
          throw new Error(data.error || "Could not load this section yet.");
        }
        if (active)
          setTest((previous) => ({
            ...previous,
            questions: previous.questions.map((question, index) =>
              index >= sectionStart && index < sectionEnd
                ? data.questions[index - sectionStart]
                : question,
            ),
          }));
      } catch (error) {
        if (active)
          setSectionLoadError(error.message || "Could not load this section.");
      }
    })();
    return () => {
      active = false;
    };
  }, [
    test,
    progress?.attemptId,
    progress?.submittedAt,
    progress?.endAt,
    activeSectionIndex,
    activeSection?.name,
    sectionStart,
    sectionEnd,
    sectionRetry,
  ]);
  const answeredCount = test
    ? test.questions.filter((q) => Number.isInteger(progress?.answers[q.id]))
        .length
    : 0;
  const sectionAnsweredCount = test
    ? test.questions
        .slice(sectionStart, sectionEnd)
        .filter((q) => Number.isInteger(progress?.answers[q.id])).length
    : 0;
  const result = progress?.result;
  const reviewQuestions =
    Array.isArray(result?.review) &&
    Array.isArray(test?.questions) &&
    result.review.length === test.questions.length &&
    result.review.every(
      (item) =>
        typeof item.prompt === "string" &&
        Array.isArray(item.options) &&
        item.options.length === 4,
    )
      ? result.review
      : (test?.questions ?? []);
  const attemptTestId = progress?.testId;
  const submittedAt = progress?.submittedAt;
  const takingTest = Boolean(test && progress && !finished);

  async function saveResponse(
    questionId,
    { updateAnswer = false, selectedOption = null, markReview = null } = {},
  ) {
    if (!progress || savingRef.current || Date.now() >= progress.endAt)
      return false;
    if (test.id === "preview") return true;
    if (!progress.attemptId) {
      setSubmitError(
        "This old attempt has no server record. Please start a new test.",
      );
      return false;
    }
    savingRef.current = true;
    setSaving(true);
    setSubmitError("");
    try {
      const response = await authFetch("/api/test?action=save-free-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: progress.attemptId,
          questionId,
          updateAnswer,
          selectedOption,
          markReview,
        }),
      });
      const data = await response.json();
      if (!response.ok || data.saved !== true)
        throw new Error(data.error || "Response was not saved.");
      return true;
    } catch (error) {
      setSubmitError(error.message || "Response was not saved. Please retry.");
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function answerQuestion(index) {
    const questionId = test.questions[current].id;
    if (
      !(await saveResponse(questionId, {
        updateAnswer: true,
        selectedOption: index,
      }))
    )
      return;
    setProgress((previous) => ({
      ...previous,
      answers: { ...previous.answers, [questionId]: index },
      visited: { ...previous.visited, [questionId]: true },
    }));
  }

  async function selectQuestion(index) {
    if (
      !test ||
      !progress ||
      finished ||
      index < sectionStart ||
      index >= sectionEnd ||
      remaining === 0
    )
      return;
    const questionId = test.questions[index].id;
    if (!(await saveResponse(questionId))) return;
    setCurrent(index);
    setProgress((previous) => ({
      ...previous,
      visited: { ...previous.visited, [questionId]: true },
    }));
  }

  async function clearResponse() {
    const questionId = test.questions[current].id;
    if (
      !(await saveResponse(questionId, {
        updateAnswer: true,
        selectedOption: null,
      }))
    )
      return;
    setProgress((previous) => {
      const answers = { ...previous.answers };
      delete answers[questionId];
      return { ...previous, answers };
    });
  }

  async function markForReview() {
    const questionId = test.questions[current].id;
    if (!(await saveResponse(questionId, { markReview: true }))) return;
    setProgress((previous) => ({
      ...previous,
      reviewed: { ...previous.reviewed, [questionId]: true },
    }));
    if (current < sectionEnd - 1) void selectQuestion(current + 1);
  }

  const summaryRows =
    test && progress
      ? sectionWindows.map(({ name, start, end }) => {
          const questions = test.questions.slice(start, end);
          const answered = questions.filter((q) =>
            Number.isInteger(progress.answers[q.id]),
          ).length;
          const marked = questions.filter((q) =>
            Boolean(progress.reviewed?.[q.id]),
          ).length;
          const notVisited = questions.filter(
            (q) =>
              !progress.visited?.[q.id] &&
              !Number.isInteger(progress.answers[q.id]) &&
              !progress.reviewed?.[q.id],
          ).length;

          return {
            name,
            total: questions.length,
            answered,
            marked,
            notVisited,
            notAnswered: questions.length - answered - notVisited,
          };
        })
      : [];

  useEffect(() => {
    if (!attemptTestId || submittedAt || !test) return;

    setCurrent((previous) =>
      previous >= sectionStart && previous < sectionEnd
        ? previous
        : sectionStart,
    );

    const questionId = test.questions[sectionStart]?.id;
    if (
      !questionId ||
      Date.now() >= (progress?.endAt ?? 0) ||
      progress?.visited?.[questionId]
    ) {
      return;
    }

    const startedAt = progress.startedAt;
    void saveResponse(questionId).then((saved) => {
      if (!saved) return;

      setProgress((previous) => {
        if (
          !previous ||
          previous.testId !== attemptTestId ||
          previous.startedAt !== startedAt ||
          previous.visited?.[questionId]
        ) {
          return previous;
        }

        return {
          ...previous,
          visited: { ...previous.visited, [questionId]: true },
        };
      });
    });
  }, [
    attemptTestId,
    submittedAt,
    test,
    sectionStart,
    sectionEnd,
    progress?.endAt,
    progress?.startedAt,
  ]);

  return (
    <div
      className={`flex flex-col bg-[#f2f2f2] text-[#222] ${takingTest ? "exam-light h-dvh overflow-hidden" : "min-h-screen"}`}>
      {!takingTest && <Header forceLight />}
      <main
        className={`w-full flex-1 ${takingTest ? "flex min-h-0 flex-col overflow-hidden" : "mx-auto max-w-6xl px-5 py-8 sm:px-6"}`}>
        {!takingTest && (
          <Link
            to="/tests"
            className="text-sm font-bold text-[#337ab7] hover:underline">
            ← Back to tests
          </Link>
        )}
        {loading ? (
          <p role="status" className="mt-10">
            Loading test...
          </p>
        ) : !test ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 dark:bg-slate-900">
            <h1 className="text-2xl font-bold">Test not available</h1>
            <p className="mt-2">
              {loadError ||
                "Choose an available test from the test series page."}
            </p>
          </section>
        ) : !progress ? (
          <section className="mt-8 max-w-3xl border border-[#ccc] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs uppercase tracking-wider text-[#555]">
              {preExamStep === "login"
                ? "Step 1 of 3 · Candidate details"
                : preExamStep === "instructions"
                  ? "Step 2 of 3 · General instructions"
                  : "Step 3 of 3 · Declaration"}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#222]">
              {preExamStep === "login"
                ? "Welcome to the mock test"
                : preExamStep === "instructions"
                  ? "General instructions"
                  : "Ready to begin?"}
            </h1>
            {id === "preview" &&
              import.meta.env.DEV &&
              preExamStep === "login" && (
                <div className="mt-5 border border-[#337ab7] bg-[#eff6fb] p-4 text-sm">
                  <label htmlFor="preview-csv" className="block font-bold">
                    Load your real-question CSV (local preview only)
                  </label>
                  <input
                    id="preview-csv"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(event) => void loadPreviewFile(event)}
                    className="mt-2 block w-full"
                  />
                  <p className="mt-2">
                    The file stays in this browser session. It is not uploaded
                    or included in the website build. Answers are not scored in
                    preview.
                  </p>
                  {previewLoaded && (
                    <p role="status" className="mt-2 font-bold text-green-700">
                      100 real questions loaded. The timer is 15 minutes per
                      section.
                    </p>
                  )}
                  {previewError && (
                    <p role="alert" className="mt-2 font-bold text-red-700">
                      {previewError}
                    </p>
                  )}
                </div>
              )}
            {preExamStep === "login" ? (
              <>
                <p className="mt-3 text-sm text-[#555]">
                  {displayTestTitle(test)} · This is an ExamByte practice login, not an SSC
                  login.
                </p>
                <label
                  htmlFor="candidate-name"
                  className="mt-6 block text-sm font-semibold">
                  Candidate name
                </label>
                <input
                  id="candidate-name"
                  value={candidateName}
                  maxLength={80}
                  onChange={(event) => setCandidateName(event.target.value)}
                  placeholder="Enter your name"
                  className="mt-2 w-full border border-[#bbb] bg-white p-3 text-[#222]"
                />
                <button
                  type="button"
                  disabled={
                    id === "preview" && import.meta.env.DEV && !previewLoaded
                  }
                  onClick={() => setPreExamStep("instructions")}
                  className="mt-6 bg-[#337ab7] px-5 py-2.5 font-bold text-white disabled:opacity-50">
                  Continue
                </button>
              </>
            ) : preExamStep === "instructions" ? (
              <>
                <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-[#333]">
                  <li>
                    {test.questions.length} questions · {test.durationMinutes}{" "}
                    minutes.
                  </li>
                  <li>
                    ExamByte practice rule:{" "}
                    {test.sections
                      ?.map(
                        (rule) => `${rule.name} ${rule.timeLimitMinutes} min`,
                      )
                      .join(" · ") || "15 minutes per section"}
                    . Finished sections lock automatically; this is a platform
                    practice rule, not an official exam timing claim.
                  </li>
                  <li>
                    +{test.marksPerCorrect} correct · −{test.deductionPerWrong}{" "}
                    wrong · 0 unanswered.
                  </li>
                  <li>
                    Answered questions marked for review are still evaluated.
                  </li>
                  <li>
                    The timer continues after refresh; the test submits
                    automatically at time over.
                  </li>
                  {test.id !== "preview" && (
                    <li className="font-bold text-amber-800">
                      You get one attempt at this test. The timer starts when
                      you press Begin and cannot be paused or restarted. You may
                      return to this page to resume before time is over.
                    </li>
                  )}
                </ul>
                <div className="mt-5 border border-[#ddd]">
                  <PaletteLegend />
                </div>
                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setPreExamStep("login")}
                    className="border border-[#bbb] px-5 py-2.5">
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreExamStep("declaration")}
                    className="bg-[#337ab7] px-5 py-2.5 font-bold text-white">
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-4 text-sm">
                  You are starting an ExamByte mock, not an official SSC
                  examination.
                </p>
                <label className="mt-5 flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={declared}
                    onChange={(event) => setDeclared(event.target.checked)}
                    className="mt-1"
                  />
                  I understand the sectional locks and that starting this test
                  uses my one attempt.
                </label>
                {submitError && (
                  <p role="alert" className="mt-4 text-sm text-red-700">
                    {submitError}
                  </p>
                )}
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setPreExamStep("instructions")}
                    className="border border-[#bbb] px-5 py-2.5">
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!declared || starting}
                    onClick={() => void start()}
                    className="bg-[#337ab7] px-5 py-2.5 font-bold text-white disabled:opacity-50">
                    {starting ? "Starting..." : "I am ready to begin"}
                  </button>
                </div>
              </>
            )}
          </section>
        ) : finished && test.id !== "preview" ? (
          <Navigate
            to={`/test/${encodeURIComponent(test.id)}/report`}
            replace
          />
        ) : finished ? (
          <section className="mt-8">
            <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-bold uppercase tracking-widest text-[#2e6da4]">
                {progress.endAt <= progress.submittedAt
                  ? "Time over"
                  : "Test submitted"}
              </p>
              <h1 className="mt-2 text-3xl font-extrabold">
                {test.id === "preview"
                  ? "Layout preview complete"
                  : "Your responses were submitted successfully"}
              </h1>
              <p className="mt-2 text-slate-600 dark:text-slate-300">
                {test.id === "preview"
                  ? "This preview was not submitted or scored. Here is the sample attempt summary."
                  : "Thank you for taking this ExamByte mock test. Here is your attempt summary."}
              </p>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <thead className="bg-slate-100 dark:bg-slate-800">
                    <tr>
                      {[
                        "Section",
                        "Total",
                        "Answered",
                        "Not answered",
                        "Marked for review",
                        "Not visited",
                      ].map((heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="border-b border-slate-200 px-3 py-3 dark:border-slate-700">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summaryRows.map((row) => (
                      <tr
                        key={row.name}
                        className="border-b border-slate-200 dark:border-slate-700">
                        <th scope="row" className="px-3 py-3 font-semibold">
                          {row.name}
                        </th>
                        <td className="px-3 py-3">{row.total}</td>
                        <td className="px-3 py-3">{row.answered}</td>
                        <td className="px-3 py-3">{row.notAnswered}</td>
                        <td className="px-3 py-3">{row.marked}</td>
                        <td className="px-3 py-3">{row.notVisited}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result && (
                <button
                  type="button"
                  onClick={() => setShowAnalysis((value) => !value)}
                  className="mt-7 rounded-lg bg-[#337ab7] px-5 py-3 font-bold text-white hover:bg-[#2e6da4]">
                  {showAnalysis
                    ? "Hide detailed analysis"
                    : "View detailed analysis & score"}
                </button>
              )}
            </div>
            {showAnalysis && result && (
              <>
                <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-7 dark:border-emerald-900 dark:bg-slate-900">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">
                    Practice complete
                  </p>
                  <h1 className="mt-2 text-3xl font-extrabold">
                    {result?.score} / {result?.maximumScore} marks
                  </h1>
                  <p className="mt-2 text-slate-600 dark:text-slate-300">
                    {result?.correct} correct · {result?.incorrect} wrong ·{" "}
                    {result?.unanswered} unanswered
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-white/80 p-4 dark:bg-slate-800">
                      <strong className="block text-2xl">
                        {result?.accuracy}%
                      </strong>
                      <span className="text-sm">
                        Accuracy of attempted questions
                      </span>
                    </div>
                    <div className="rounded-xl bg-white/80 p-4 dark:bg-slate-800">
                      <strong className="block text-2xl">
                        {result?.attempted}
                      </strong>
                      <span className="text-sm">Attempted</span>
                    </div>
                    <div className="rounded-xl bg-white/80 p-4 dark:bg-slate-800">
                      <strong className="block text-2xl">
                        {result?.unanswered}
                      </strong>
                      <span className="text-sm">Unanswered</span>
                    </div>
                  </div>
                  {result?.sections?.length > 0 && (
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      {result.sections.map((section) => (
                        <div
                          key={section.section}
                          className="rounded-xl bg-white/70 p-3 text-sm dark:bg-slate-800">
                          <strong>{section.section}</strong>
                          <p>
                            {section.score} / {section.maximumScore} marks ·{" "}
                            {section.correct} correct · {section.incorrect}{" "}
                            wrong · {section.unanswered} unanswered ·{" "}
                            {section.accuracy}% accuracy
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link
                    to={`/test/${encodeURIComponent(test.id)}/report`}
                    className="mt-5 inline-flex rounded-xl bg-slate-900 px-5 py-3 font-bold text-white hover:bg-slate-700">
                    Open printable paper and answer key
                  </Link>
                  {test.id === "preview" && (
                    <button
                      type="button"
                      onClick={start}
                      className="mt-6 rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-bold text-slate-900 hover:bg-slate-100">
                      Try again
                    </button>
                  )}
                </div>
                <h2 className="mt-10 text-2xl font-extrabold">
                  Answers and explanations
                </h2>
                <div className="mt-5 space-y-4">
                  {reviewQuestions.map((q, index) => {
                    const review = result?.review?.find(
                      (item) => item.id === q.id,
                    );
                    const choice = review
                      ? review.selectedIndex
                      : progress.answers[q.id];
                    const { passage, question } = splitQuestionPrompt(
                      q.prompt,
                      q.section,
                    );
                    const showPassage =
                      passage &&
                      (index === 0 ||
                        reviewQuestions[index - 1]?.prompt?.split("\n\n")[0] !==
                          passage);
                    return (
                      <article
                        key={q.id}
                        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
                        <p className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                          {q.section} · Question {index + 1}
                        </p>
                        {showPassage && (
                          <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-sm leading-relaxed dark:bg-slate-800">
                            {passage}
                          </p>
                        )}
                        <h3 className="mt-3 whitespace-pre-line text-lg font-bold">
                          {question}
                        </h3>
                        <p className="mt-3">
                          Your answer:{" "}
                          {Number.isInteger(choice)
                            ? q.options[choice]
                            : "Not answered"}
                        </p>
                        <p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-300">
                          Correct answer: {q.options[review?.correctIndex]}
                        </p>
                        <p className="mt-2 text-slate-600 dark:text-slate-300">
                          {review?.explanation}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        ) : (
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {submitError && (
              <p
                role="alert"
                className="shrink-0 bg-red-50 px-4 py-2 text-sm text-red-900">
                {submitError}{" "}
                {remaining === 0 && (
                  <button
                    type="button"
                    className="font-bold underline"
                    onClick={() => void submit()}>
                    Retry submission
                  </button>
                )}
              </p>
            )}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 bg-[#2e6da4] px-3 py-2 text-white sm:px-5">
              <h1 className="text-base font-bold sm:text-lg">
                ExamByte · {displayTestTitle(test)}
              </h1>
              <div className="flex gap-2 text-xs sm:text-sm">
                <button
                  type="button"
                  onClick={() => setExamModal("paper")}
                  className="border border-white/70 px-2 py-1">
                  Question Paper
                </button>
                <button
                  type="button"
                  onClick={() => setExamModal("instructions")}
                  className="border border-white/70 px-2 py-1">
                  Instructions
                </button>
              </div>
            </header>
            {resumedAttempt && remaining > 0 && (
              <p role="status" className="shrink-0 border-b border-[#ccc] bg-[#eff6fb] px-4 py-2 text-sm text-[#22425d]">
                Your saved attempt has resumed. The timer continued while you were away.
              </p>
            )}
            <div className="flex shrink-0 items-center justify-between border-b border-[#ccc] bg-[#eee] px-3 py-1 sm:px-5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 place-items-center rounded-full bg-[#ccc] font-bold">
                  {(progress.candidateName || "S").charAt(0).toUpperCase()}
                </span>
                <span className="text-sm font-semibold">
                  {progress.candidateName || "Student"}
                </span>
              </div>
              <div
                role="timer"
                aria-label={`Time remaining in ${activeSectionName}`}
                className="text-right">
                <span className="block text-xs">Section time left</span>
                <strong className="text-2xl tabular-nums text-[#a94442]">
                  {String(Math.floor(sectionRemaining / 60)).padStart(2, "0")}:
                  {String(sectionRemaining % 60).padStart(2, "0")}
                </strong>
              </div>
            </div>
            {isFullMock && (
              <nav
                aria-label="Exam sections"
                className="grid shrink-0 grid-cols-2 border-b border-[#ccc] bg-[#f5f5f5] sm:grid-cols-4">
                {sectionWindows.map(({ name }, index) => (
                  <button
                    key={name}
                    type="button"
                    disabled={index !== activeSectionIndex || remaining === 0}
                    aria-current={
                      index === activeSectionIndex ? "step" : undefined
                    }
                    className={`min-h-10 border-r border-[#ccc] px-1 py-1 text-xs font-bold sm:text-sm ${index === activeSectionIndex ? "bg-[#337ab7] text-white" : "bg-[#e4e4e4] text-[#777]"}`}>
                    {name}
                    {index !== activeSectionIndex ? " 🔒" : ""}
                  </button>
                ))}
              </nav>
            )}
            {remaining === 0 && (
              <p
                role="status"
                className="shrink-0 bg-amber-100 px-4 py-2 text-center text-sm font-semibold">
                Time is up! Your responses are being submitted automatically.
              </p>
            )}
            <details
              ref={mobilePalette}
              className="max-h-[24vh] shrink-0 overflow-y-auto border-b border-[#ccc] bg-[#f7f7f7] p-2 lg:hidden">
              <summary className="cursor-pointer font-bold">
                Question palette · {sectionAnsweredCount} answered
              </summary>
              <div className="mt-4 max-h-[25vh] overflow-y-auto">
                <QuestionPalette
                  test={test}
                  progress={progress}
                  current={current}
                  sectionStart={sectionStart}
                  sectionEnd={sectionEnd}
                  onSelect={(index) => {
                    void selectQuestion(index);
                    mobilePalette.current.open = false;
                  }}
                />
                {test.id !== "preview" && (
                  <div
                    role="note"
                    className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                    <strong className="block text-base">
                      One attempt only
                    </strong>
                    <p className="mt-1">
                      Reading these instructions does not use your attempt.
                      Pressing “I am ready to begin” starts your only attempt
                      and its timer. Leaving or refreshing does not pause the
                      timer; you can resume the same attempt, but you cannot
                      start this test again after time over.
                    </p>
                  </div>
                )}
              </div>
              <PaletteLegend />
            </details>
            <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,3fr)_minmax(270px,1fr)]">
              <div
                id="active-question"
                className="flex min-h-0 flex-col overflow-hidden border-r border-[#ccc] bg-white">
                <div className="min-h-0 flex-1 overflow-hidden p-3 sm:p-5">
                  <div className="flex items-center justify-between border-b border-[#ddd] bg-[#f8f8f8] px-2 py-2 text-xs sm:text-sm">
                    <span>
                      <strong>Question {current + 1}</strong> ·{" "}
                      {activeSectionName}
                    </span>
                    <span>
                      +{test.marksPerCorrect} / −{test.deductionPerWrong}
                    </span>
                  </div>
                  <div className="mt-3">
                    {!activeQuestionReady && (
                      <p
                        role="status"
                        className="rounded-lg bg-amber-50 p-4 text-sm">
                        {sectionLoadError ||
                          "Loading this section's questions..."}
                        {sectionLoadError && (
                          <button
                            type="button"
                            className="ml-2 font-bold underline"
                            onClick={() =>
                              setSectionRetry((value) => value + 1)
                            }>
                            Retry
                          </button>
                        )}
                      </p>
                    )}
                    {(() => {
                      const { passage, question } = splitQuestionPrompt(
                        test.questions[current].prompt || "",
                        test.questions[current].section,
                      );
                      return (
                        <>
                          {passage && (
                            <div className="mb-3 max-h-24 overflow-y-auto border border-[#ddd] bg-[#fafafa] p-2 text-xs leading-5 sm:max-h-36">
                              <p className="mb-1 font-bold">Read the passage</p>
                              <p className="whitespace-pre-line">{passage}</p>
                            </div>
                          )}
                          <h2 className="whitespace-pre-line text-sm font-semibold leading-snug sm:text-base">
                            {question}
                          </h2>
                        </>
                      );
                    })()}
                  </div>
                  <fieldset
                    disabled={
                      sectionRemaining === 0 ||
                      !activeQuestionReady ||
                      submitting ||
                      saving ||
                      current < sectionStart ||
                      current >= sectionEnd
                    }
                    className="mt-4 space-y-2">
                    <legend className="sr-only">Select one answer</legend>
                    {test.questions[current].options.map((option, index) => (
                      <label
                        key={index}
                        className="flex min-h-10 cursor-pointer items-center gap-3 border border-[#ddd] bg-white px-3 py-1.5 text-sm hover:bg-[#eff6fb] has-[:checked]:border-[#337ab7] has-[:checked]:bg-[#eaf2f8]">
                        <input
                          type="radio"
                          name={`question-${test.questions[current].id}`}
                          checked={
                            progress.answers[test.questions[current].id] ===
                            index
                          }
                          onChange={() => void answerQuestion(index)}
                          className="h-4 w-4 shrink-0 accent-[#337ab7]"
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </fieldset>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 border-t border-[#ccc] bg-[#f4f4f4] p-2 text-xs sm:p-3 sm:text-sm">
                  <button
                    type="button"
                    disabled={
                      saving || current <= sectionStart || remaining === 0
                    }
                    onClick={() => void selectQuestion(current - 1)}
                    className="border border-[#bbb] bg-white px-2 py-2 disabled:opacity-40">
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={saving || remaining === 0 || !activeQuestionReady}
                    onClick={() => void markForReview()}
                    className="border border-[#6f42c1] bg-white px-2 py-2 text-[#6f42c1] disabled:opacity-40">
                    Mark for Review &amp; Next
                  </button>
                  <button
                    type="button"
                    disabled={saving || remaining === 0 || !activeQuestionReady}
                    onClick={() => void clearResponse()}
                    className="border border-[#bbb] bg-white px-2 py-2 disabled:opacity-40">
                    Clear Response
                  </button>
                  <button
                    type="button"
                    disabled={
                      saving || current >= sectionEnd - 1 || remaining === 0
                    }
                    onClick={() => void selectQuestion(current + 1)}
                    className="ml-auto bg-[#337ab7] px-3 py-2 font-bold text-white disabled:opacity-40">
                    {saving ? "Saving..." : "Save & Next"}
                  </button>
                </div>
              </div>
              <aside className="hidden min-h-0 bg-[#f7f7f7] lg:flex lg:flex-col">
                <nav
                  aria-label="Questions"
                  className="flex min-h-0 flex-1 flex-col">
                  <h2 className="shrink-0 border-b border-[#ccc] bg-[#e9e9e9] px-3 py-2 text-sm font-bold">
                    Question Palette · {activeSectionName}
                  </h2>
                  <PaletteLegend />
                  <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    <QuestionPalette
                      test={test}
                      progress={progress}
                      current={current}
                      sectionStart={sectionStart}
                      sectionEnd={sectionEnd}
                      onSelect={(index) => void selectQuestion(index)}
                    />
                  </div>
                  <div className="shrink-0 border-t border-[#ccc] bg-white p-2">
                    <button
                      type="button"
                      disabled
                      className="w-full bg-[#337ab7] px-3 py-2 text-sm font-bold text-white opacity-50">
                      Submit (automatic at time over)
                    </button>
                  </div>
                </nav>
              </aside>
            </div>
            {confirmSubmit && (
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="submit-title"
                className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-5">
                <div className="w-full max-w-md rounded-2xl bg-white p-7 text-slate-900">
                  <h2 id="submit-title" className="text-xl font-extrabold">
                    Submit this test?
                  </h2>
                  <p className="mt-3">
                    You answered {answeredCount} of {test.questions.length}. You
                    cannot change this attempt after submitting.
                  </p>
                  <div className="mt-6 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmSubmit(false)}
                      className="rounded-xl border px-5 py-2.5 font-semibold">
                      Keep working
                    </button>
                    <button
                      type="button"
                      onClick={() => void submit()}
                      className="rounded-xl bg-amber-400 px-5 py-2.5 font-bold">
                      Submit
                    </button>
                  </div>
                </div>
              </div>
            )}
            {examModal && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={
                  examModal === "paper" ? "Question paper" : "Instructions"
                }
                className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
                <div className="flex max-h-[85vh] w-full max-w-2xl flex-col bg-white shadow-xl">
                  <div className="flex items-center justify-between bg-[#2e6da4] px-4 py-3 font-bold text-white">
                    <h2>
                      {examModal === "paper"
                        ? `Question Paper · ${activeSectionName}`
                        : "Instructions"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setExamModal("")}
                      aria-label="Close"
                      className="px-2 text-xl">
                      ×
                    </button>
                  </div>
                  <div className="overflow-y-auto p-4 text-sm">
                    {examModal === "paper" ? (
                      test.questions
                        .slice(sectionStart, sectionEnd)
                        .map((q, n) => (
                          <p key={q.id} className="border-b border-[#ddd] py-3">
                            <strong>{n + 1}.</strong>{" "}
                            {splitQuestionPrompt(q.prompt, q.section).question}
                          </p>
                        ))
                    ) : (
                      <ul className="list-disc space-y-2 pl-5">
                        <li>
                          ExamByte practice:{" "}
                          {sectionRules
                            .map(
                              (rule) =>
                                `${rule.name} ${rule.timeLimitMinutes} min`,
                            )
                            .join(" · ")}
                          . A section locks when its time ends.
                        </li>
                        <li>
                          +{test.marksPerCorrect} correct; −
                          {test.deductionPerWrong} wrong; 0 unanswered.
                        </li>
                        <li>Responses submit automatically at time over.</li>
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExamModal("")}
                    className="m-4 self-end bg-[#337ab7] px-4 py-2 text-white">
                    Close
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
      {!takingTest && <Footer />}
    </div>
  );
}
