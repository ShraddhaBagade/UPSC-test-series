import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useParams } from "react-router-dom";
import { authFetch } from "../lib/authFetch";
import { useAuth } from "../lib/AuthContext";
import Header from "../components/Header";

const COLORS = {
  correct: "#10b981",
  incorrect: "#f97373",
  unanswered: "#94a3b8",
};
const LABELS = {
  correct: "Correct",
  incorrect: "Incorrect",
  unanswered: "Unanswered",
};
const TABS = [
  { id: "score", label: "Score & overview" },
  { id: "sections", label: "Section analysis" },
  { id: "answers", label: "Answer review" },
  { id: "pdf", label: "Answer PDF" },
];

function formatDateTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(date);
}

function mockTitle(report) {
  const number =
    report?.testId?.match(/(?:^|[-_])(\d+)$/)?.[1] ??
    report?.title?.match(/\b(?:mock|test)\s*(?:no\.?\s*)?0*(\d+)\b/i)?.[1];
  return number
    ? `SSC CHSL Mock Test ${String(Number(number)).padStart(2, "0")}`
    : report?.title || "SSC CHSL Mock Test";
}

function piePath(start, end) {
  const center = 100;
  const radius = 90;
  const point = (angle) => {
    const radians = ((angle - 90) * Math.PI) / 180;
    return [
      center + radius * Math.cos(radians),
      center + radius * Math.sin(radians),
    ];
  };
  const [x1, y1] = point(start);
  const [x2, y2] = point(end);
  return `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
}

function ResultPie({ data, compact = false }) {
  const total = ["correct", "incorrect", "unanswered"].reduce(
    (sum, key) => sum + (Number(data?.[key]) || 0),
    0,
  );
  let angle = 0;

  return (
    <div
      className={`flex flex-wrap items-center ${compact ? "gap-4" : "gap-6"}`}>
      <svg
        viewBox="0 0 200 200"
        className={compact ? "h-28 w-28 shrink-0" : "h-44 w-44 shrink-0"}
        role="img"
        aria-label={`${data?.correct ?? 0} correct, ${data?.incorrect ?? 0} incorrect, ${data?.unanswered ?? 0} unanswered`}>
        {!total && <circle cx="100" cy="100" r="90" fill="#e2e8f0" />}
        {total > 0 &&
          ["correct", "incorrect", "unanswered"].map((key) => {
            const count = Number(data?.[key]) || 0;
            if (!count) return null;
            const start = angle;
            angle += (count / total) * 360;
            return count === total ? (
              <circle key={key} cx="100" cy="100" r="90" fill={COLORS[key]} />
            ) : (
              <path
                key={key}
                d={piePath(start, angle)}
                fill={COLORS[key]}
                stroke="white"
                strokeWidth="2"
              />
            );
          })}
      </svg>
      <div className="min-w-[150px] space-y-2 text-sm">
        {["correct", "incorrect", "unanswered"].map((key) => (
          <div key={key} className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: COLORS[key] }}
            />
            <span className="text-slate-600">{LABELS[key]}</span>
            <strong className="ml-auto pl-3 text-slate-950">
              {Number(data?.[key]) || 0}
              <span className="ml-1 font-normal text-slate-500">
                (
                {total
                  ? Math.round(((Number(data?.[key]) || 0) / total) * 100)
                  : 0}
                %)
              </span>
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value, detail, tone = "amber" }) {
  const tones = {
    amber: "border-amber-200 bg-gradient-to-br from-amber-50 to-white",
    cyan: "border-cyan-200 bg-gradient-to-br from-cyan-50 to-white",
    violet: "border-violet-200 bg-gradient-to-br from-violet-50 to-white",
    rose: "border-rose-200 bg-gradient-to-br from-rose-50 to-white",
  };
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm ${tones[tone]}`}>
      <span
        className={`absolute left-0 top-0 h-1 w-full ${tone === "amber" ? "bg-amber-400" : tone === "cyan" ? "bg-cyan-400" : tone === "violet" ? "bg-violet-400" : "bg-rose-400"}`}
      />
      <p className="text-sm font-semibold text-slate-600">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
        {value}
      </p>
      {detail && <p className="mt-2 text-xs text-slate-600">{detail}</p>}
    </div>
  );
}

function AnswerCard({ item, index, showPassage }) {
  const selected = Number.isInteger(item.selectedIndex)
    ? item.selectedIndex
    : null;
  const correct = item.correctIndex;
  const status =
    selected === null
      ? "unanswered"
      : selected === correct
        ? "correct"
        : "incorrect";
  const label =
    status === "incorrect"
      ? `Incorrect · You chose ${String.fromCharCode(65 + selected)}`
      : status === "correct"
        ? "Correct"
        : "Unanswered";
  const compactOptions = item.options.every(
    (option) => String(option).length <= 55,
  );
  const { passage, question } = printQuestionParts(item);

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${status === "correct" ? "border-emerald-200" : status === "incorrect" ? "border-rose-200" : "border-amber-200"}`}>
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 text-sm sm:px-6 ${status === "correct" ? "border-emerald-100 bg-emerald-50/70" : status === "incorrect" ? "border-rose-100 bg-rose-50/70" : "border-amber-100 bg-amber-50/70"}`}>
        <span className="font-semibold text-slate-700">
          <strong className="mr-2 text-slate-950">
            Q{item.questionNumber ?? index + 1}
          </strong>
          {item.section}
        </span>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${status === "correct" ? "border-emerald-200 bg-white text-emerald-800" : status === "incorrect" ? "border-rose-200 bg-white text-rose-800" : "border-amber-200 bg-white text-amber-900"}`}>
          {label}
        </span>
      </div>
      <div className="px-5 py-4 sm:px-6">
        {showPassage && passage && (
          <p className="mb-3 whitespace-pre-line rounded-lg border-l-2 border-slate-300 bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-700">
            <strong>Passage:</strong> {passage}
          </p>
        )}
        <h3 className="whitespace-pre-line text-base font-semibold leading-relaxed text-slate-950">
          {question}
        </h3>
        <ol
          className={`mt-4 grid gap-2 ${compactOptions ? "sm:grid-cols-2" : ""}`}
          type="A">
          {item.options.map((option, optionIndex) => {
            const isCorrect = optionIndex === correct;
            const isWrongChoice =
              status === "incorrect" && optionIndex === selected;
            return (
              <li
                key={optionIndex}
                className={`flex gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed ${isCorrect ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-950" : isWrongChoice ? "border-rose-300 bg-rose-50 text-rose-900" : "border-slate-200 bg-white text-slate-700"}`}>
                <strong>{String.fromCharCode(65 + optionIndex)}.</strong>
                <span className="min-w-0 whitespace-pre-line">{option}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 whitespace-pre-line border-l-2 border-amber-400 pl-3 text-sm leading-relaxed text-slate-700">
          <strong className="text-slate-950">Explanation:</strong>{" "}
          {item.explanation || "No explanation supplied."}
        </p>
      </div>
    </article>
  );
}

function SectionTable({ sections }) {
  const rowColors = [
    "bg-violet-50/40",
    "bg-sky-50/40",
    "bg-amber-50/40",
    "bg-emerald-50/40",
  ];
  const edgeColors = [
    "border-l-violet-400",
    "border-l-sky-400",
    "border-l-amber-400",
    "border-l-emerald-400",
  ];
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[620px] text-left text-sm">
        <thead className="bg-[#eee7fa] text-slate-900">
          <tr>
            {[
              "Section",
              "Score",
              "Correct",
              "Incorrect",
              "Unanswered",
              "Accuracy",
            ].map((heading) => (
              <th key={heading} scope="col" className="px-4 py-3 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sections.map((section, index) => (
            <tr
              key={section.section}
              className={rowColors[index % rowColors.length]}>
              <th
                scope="row"
                className={`border-l-4 px-4 py-3 font-bold ${edgeColors[index % edgeColors.length]}`}>
                {section.section}
              </th>
              <td className="px-4 py-3 font-bold text-slate-900">
                {section.score} / {section.maximumScore}
              </td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-emerald-100 px-2 py-1 font-bold text-emerald-800">
                  {section.correct}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-rose-100 px-2 py-1 font-bold text-rose-800">
                  {section.incorrect}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-amber-100 px-2 py-1 font-bold text-amber-900">
                  {section.unanswered}
                </span>
              </td>
              <td className="px-4 py-3 font-semibold">{section.accuracy}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PrintSectionTable({ sections }) {
  return (
    <table className="print-section-table w-full text-left">
      <thead>
        <tr>
          {["Section", "Score", "Correct", "Wrong", "Skipped", "Accuracy"].map(
            (label) => (
              <th key={label}>{label}</th>
            ),
          )}
        </tr>
      </thead>
      <tbody>
        {sections.map((section) => (
          <tr key={section.section}>
            <th scope="row">{section.section}</th>
            <td>
              {section.score} / {section.maximumScore}
            </td>
            <td>{section.correct}</td>
            <td>{section.incorrect}</td>
            <td>{section.unanswered}</td>
            <td>{section.accuracy}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function printQuestionParts(item) {
  if (item.section !== "English" || !item.prompt?.includes("\n\n")) {
    return { passage: "", question: item.prompt };
  }
  const paragraphs = item.prompt.split("\n\n");
  return {
    passage: paragraphs.slice(0, -1).join("\n\n"),
    question: paragraphs.at(-1),
  };
}

function PrintAnswerCard({ item, index, showPassage }) {
  const selected = Number.isInteger(item.selectedIndex)
    ? item.selectedIndex
    : null;
  const correct = item.correctIndex;
  const status =
    selected === null
      ? "unanswered"
      : selected === correct
        ? "correct"
        : "incorrect";
  const statusLabel =
    status === "incorrect"
      ? `Incorrect · You chose ${String.fromCharCode(65 + selected)}`
      : status === "correct"
        ? "Correct"
        : "Unanswered";
  const compactOptions = item.options.every(
    (option) => String(option).length <= 55,
  );
  const { passage, question } = printQuestionParts(item);
  return (
    <article className="report-print-question">
      <div className="print-question-head">
        <span>
          <strong>Q{item.questionNumber ?? index + 1}.</strong> {item.section}
        </span>
        <strong className={`print-status print-status-${status}`}>
          {statusLabel}
        </strong>
      </div>
      {showPassage && passage && (
        <p className="print-passage">
          <strong>Passage:</strong> {passage}
        </p>
      )}
      <p className="print-question-prompt">{question}</p>
      <div
        className={`print-options ${compactOptions ? "print-options-two" : ""}`}>
        {item.options.map((option, optionIndex) => {
          const isCorrect = optionIndex === correct;
          const isWrongChoice =
            status === "incorrect" && optionIndex === selected;
          return (
            <div
              key={optionIndex}
              className={`print-option ${isCorrect ? "print-option-correct" : ""} ${isWrongChoice ? "print-option-selected" : ""}`}>
              <strong>{String.fromCharCode(65 + optionIndex)}.</strong>
              <span>{option}</span>
            </div>
          );
        })}
      </div>
      <p className="print-explanation">
        <strong>Explanation:</strong>{" "}
        {item.explanation || "No explanation supplied."}
      </p>
    </article>
  );
}

export default function TestReport() {
  const { id } = useParams();
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [profileName, setProfileName] = useState("");
  const [testStartedAt, setTestStartedAt] = useState(null);
  const [pdfPreparedAt, setPdfPreparedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [tab, setTab] = useState("score");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [answerFilter, setAnswerFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(10);

  const studentName =
    profileName ||
    user?.user_metadata?.full_name?.trim() ||
    user?.user_metadata?.name?.trim() ||
    "";
  const studentEmail = user?.email || "";
  const pdfReady = Boolean(studentName && studentEmail);
  const pdfTitle = mockTitle(report);

  useEffect(() => {
    setProfileName("");
    if (!report || !user?.id) return undefined;
    let active = true;
    authFetch("/api/my-profile", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active) setProfileName(data?.profile?.fullName?.trim() || "");
      })
      .catch(() => {
        /* Auth metadata may still contain the name. */
      });
    return () => {
      active = false;
    };
  }, [report, user?.id]);

  useEffect(() => {
    if (!report) return undefined;
    const previousTitle = document.title;
    document.title = pdfTitle;
    return () => {
      document.title = previousTitle;
    };
  }, [report, pdfTitle]);

  function printPdf() {
    if (!report || !pdfReady) return;
    flushSync(() => setPdfPreparedAt(new Date()));
    window.print();
  }

  useEffect(() => {
    let active = true;
    setReport(null);
    setTestStartedAt(null);
    setLoading(true);
    setError("");
    (async () => {
      try {
        const resume = await authFetch("/api/test?action=resume-free-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ testId: id }),
        });
        const attempt = await resume.json();
        if (!resume.ok || attempt.testId !== id || !attempt.attemptId) {
          throw new Error(
            attempt.error || "No attempt was found for this test.",
          );
        }
        if (
          !attempt.submittedAt &&
          Date.now() < Date.parse(attempt.expiresAt)
        ) {
          throw new Error(
            "Your test is still in progress. Return to it to continue; results appear when the time is over.",
          );
        }
        const response = await authFetch("/api/test?action=submit-free-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId: attempt.attemptId }),
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Your results are not available yet.");
        if (
          data.testId !== id ||
          !Array.isArray(data.sections) ||
          !Array.isArray(data.review)
        ) {
          throw new Error(
            "The result data is incomplete. Please try again later.",
          );
        }
        if (active) {
          setTestStartedAt(attempt.startedAt);
          setReport(data);
        }
      } catch (loadError) {
        if (active)
          setError(loadError.message || "Could not load your result.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, retry]);

  const sections = report?.sections ?? [];
  const questions = report?.review ?? [];
  const filteredQuestions = questions.filter(
    (item) =>
      (sectionFilter === "all" || item.section === sectionFilter) &&
      (answerFilter === "all" || item.status === answerFilter),
  );
  const visibleQuestions = filteredQuestions.slice(0, visibleCount);

  return (
    <div className="report-shell min-h-screen bg-gradient-to-b from-[#fffaf3] via-[#f8f5ff] to-[#effbf5] text-slate-950">
      <style>{`
        .report-print { display: none; }
        @page {
          size: A4;
          margin: 18mm 14mm 16mm;
          @top-left {
            content: ${JSON.stringify(pdfTitle)};
            font: bold 8pt Arial, sans-serif;
            color: #0f172a;
          }
          @top-right {
            content: ${JSON.stringify(`PDF prepared: ${formatDateTime(pdfPreparedAt)}`)};
            font: 7pt Arial, sans-serif;
            color: #475569;
          }
          @bottom-center {
            content: "Page " counter(page) " / " counter(pages);
            font: 8pt Arial, sans-serif;
            color: #475569;
          }
        }
        @media print {
          html, body, .report-shell { background: #fff !important; color: #0f172a !important; }
          .report-screen { display: none !important; }
          .report-print { display: block !important; font: 9.5pt/1.45 Arial, sans-serif; }
          .report-watermark {
            position: fixed;
            top: 45%; left: 50%;
            width: 170mm;
            transform: translate(-50%, -50%) rotate(-28deg);
            text-align: center;
            overflow-wrap: anywhere;
            color: #334155;
            opacity: 0.11;
            font: bold 20pt Arial, sans-serif;
            line-height: 1.45;
            z-index: 10;
            pointer-events: none;
          }
          .print-cover-top { border-bottom: 2px solid #f5b400; padding: 0 0 5mm; }
          .print-cover-kicker { margin: 0 0 1.5mm; color: #92400e; font-size: 8pt; font-weight: 700; letter-spacing: 1.4px; }
          .print-cover-title { margin: 0; color: #0f172a; font-size: 20pt; line-height: 1.2; }
          .print-cover-date { margin: 3mm 0 0; color: #475569; font-size: 9pt; }
          .print-score-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin: 7mm 0; }
          .print-score-box { border: 1px solid #cbd5e1; border-left: 3px solid #f5b400; border-radius: 3mm; padding: 4mm; }
          .print-score-label { display: block; color: #475569; font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
          .print-score-number { display: block; margin-top: 1mm; font-size: 20pt; font-weight: 800; line-height: 1.2; }
          .print-score-sub { display: block; margin-top: 1mm; color: #475569; font-size: 8pt; }
          .print-summary { border: 1px solid #cbd5e1; border-radius: 3mm; padding: 4mm; }
          .print-summary-title { margin: 0 0 3mm; font-size: 11pt; }
          .print-summary-layout { display: flex; align-items: center; gap: 9mm; }
          .print-section-heading { margin: 6mm 0 3mm; font-size: 11pt; }
          .print-section-table { border-collapse: collapse; font-size: 8.5pt; }
          .print-section-table th, .print-section-table td { border-bottom: 1px solid #cbd5e1; padding: 2.5mm 2mm; }
          .print-section-table thead th { border-bottom: 2px solid #334155; font-weight: 700; color: #334155; }
          .report-print-question { break-inside: avoid; page-break-inside: avoid; border-bottom: 1px solid #cbd5e1; padding: 4mm 0 5mm; }
          .print-question-head { display: flex; justify-content: space-between; gap: 5mm; color: #475569; font-size: 8.5pt; }
          .print-question-head strong { color: #0f172a; }
          .print-status { border: 1px solid currentColor; border-radius: 99px; padding: .6mm 2.5mm; font-size: 7.5pt; white-space: nowrap; }
          .print-question-head .print-status-correct { color: #047857; background: #ecfdf5; }
          .print-question-head .print-status-incorrect { color: #be123c; background: #fff1f2; }
          .print-question-head .print-status-unanswered { color: #92400e; background: #fffbeb; }
          .print-question-prompt { margin: 2mm 0 2.5mm; white-space: pre-line; font-size: 9.5pt; font-weight: 600; line-height: 1.4; }
          .print-passage { margin: 2mm 0 3mm; border-left: 2px solid #94a3b8; padding-left: 2mm; white-space: pre-line; font-size: 8.5pt; line-height: 1.4; }
          .print-options { display: grid; grid-template-columns: 1fr; column-gap: 5mm; row-gap: 1mm; }
          .print-options-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .print-option { display: flex; align-items: baseline; gap: 1.5mm; border: 1px solid transparent; border-radius: 2mm; padding: 1mm 2mm; font-size: 8.5pt; line-height: 1.35; overflow-wrap: anywhere; }
          .print-option-correct { border-color: #059669; background: #ecfdf5; color: #065f46; font-weight: 700; }
          .print-option-selected { border-color: #e11d48; background: #fff1f2; color: #9f1239; }
          .print-explanation { margin: 2.5mm 0 0; border-left: 2px solid #f5b400; padding-left: 2mm; color: #334155; font-size: 8.5pt; line-height: 1.4; white-space: pre-line; }
          .report-print-section { margin-top: 7mm; }
          .report-print svg, .print-status, .print-option { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .report-print article { box-shadow: none !important; }
        }
      `}</style>

      <div className="report-screen">
        <Header />
      </div>
      <main className="report-screen mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/tests"
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:text-amber-800">
          ← Back to test series
        </Link>
        {loading ? (
          <div role="status" className="mt-8 rounded-2xl bg-white p-8">
            Loading your result...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-amber-200 bg-white p-8">
            <h1 className="text-2xl font-bold">Result not available</h1>
            <p className="mt-2 text-slate-700">{error}</p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="rounded-xl bg-amber-400 px-4 py-2 font-bold">
                Try loading again
              </button>
              <Link
                to={`/test/${encodeURIComponent(id)}`}
                className="font-bold text-amber-800 underline">
                Return to test
              </Link>
            </div>
          </div>
        ) : (
          report && (
            <>
              <div className="relative mt-6 overflow-hidden rounded-[2rem] border border-[#e8d8f2] bg-gradient-to-br from-[#fff0dc] via-[#efe8fa] to-[#dcf5e9] p-6 text-slate-950 shadow-xl shadow-violet-100/60 sm:p-9">
                <div className="pointer-events-none absolute -right-16 -top-28 h-64 w-64 rounded-full border-[32px] border-white/35" />
                <div className="pointer-events-none absolute -bottom-24 right-1/4 h-48 w-48 rounded-full bg-[#f9d4b2]/50 blur-3xl" />
                <div className="relative grid items-center gap-7 sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="inline-flex rounded-full border border-amber-300 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-900">
                      ExamByte · Performance report
                    </p>
                    <h1 className="mt-5 max-w-2xl text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                      {report.title}
                    </h1>
                    <p className="mt-3 text-sm text-slate-700">
                      Completed attempt{" "}
                      <span className="mx-2 text-amber-700">•</span>{" "}
                      {report.total} questions{" "}
                      <span className="mx-2 text-amber-700">•</span> Personal
                      answer key
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-900">
                        {report.correct} correct
                      </span>
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-rose-900">
                        {report.incorrect} incorrect
                      </span>
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900">
                        {report.unanswered} unanswered
                      </span>
                    </div>
                  </div>
                  <div className="w-fit rounded-2xl border border-white bg-white/75 px-6 py-5 shadow-sm backdrop-blur-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                      Your score
                    </p>
                    <p className="mt-2 text-4xl font-extrabold tabular-nums text-slate-950">
                      {report.score}
                      <span className="ml-1 text-xl font-medium text-slate-600">
                        / {report.maximumScore}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Includes negative marking
                    </p>
                  </div>
                </div>
              </div>

              <nav
                aria-label="Result views"
                className="mt-7 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                {TABS.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-current={tab === item.id ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${tab === item.id ? "bg-[#e9ddf8] text-[#31254a] shadow-sm ring-1 ring-[#d6c4ed]" : "text-slate-600 hover:bg-[#fff2df] hover:text-slate-950"}`}>
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${tab === item.id ? "bg-white text-[#594277]" : "bg-slate-100 text-slate-500"}`}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {item.label}
                  </button>
                ))}
              </nav>

              {tab === "score" && (
                <section
                  aria-label="Score and overview"
                  className="mt-7 space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Metric
                      tone="amber"
                      label="Correct answers"
                      value={report.correct}
                      detail={`Out of ${report.total} questions`}
                    />
                    <Metric
                      tone="cyan"
                      label="Accuracy"
                      value={`${report.accuracy}%`}
                      detail="Correct out of attempted"
                    />
                    <Metric
                      tone="violet"
                      label="Attempted"
                      value={`${report.attempted} / ${report.total}`}
                    />
                    <Metric
                      tone="rose"
                      label="Unanswered"
                      value={report.unanswered}
                    />
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-emerald-50 p-6 shadow-sm sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
                      At a glance
                    </p>
                    <h2 className="mt-2 text-xl font-extrabold">
                      Question breakdown
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Based on your saved answers, not estimated activity.
                    </p>
                    <div className="mt-6">
                      <ResultPie data={report} />
                    </div>
                  </div>
                  <div className="rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-6">
                    <h2 className="text-xl font-extrabold">
                      Turn your result into progress
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                      Review incorrect and unanswered questions, then save your
                      answer report as a PDF.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswerFilter("incorrect");
                          setVisibleCount(10);
                          setTab("answers");
                        }}
                        className="rounded-xl border border-[#d6c4ed] bg-[#e9ddf8] px-4 py-2.5 text-sm font-bold text-[#31254a] hover:bg-[#dfcff3]">
                        Review mistakes →
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("pdf")}
                        className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-amber-100">
                        Save answer PDF
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {tab === "sections" && (
                <section
                  aria-label="Section analysis"
                  className="mt-7 space-y-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
                      Find your strengths
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold">
                      Section analysis
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      See exactly where marks were gained and lost.
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {sections.map((section, index) => (
                      <article
                        key={section.section}
                        className={`overflow-hidden rounded-3xl border p-6 shadow-sm ${["border-violet-200 bg-gradient-to-br from-violet-50 to-white", "border-sky-200 bg-gradient-to-br from-sky-50 to-white", "border-amber-200 bg-gradient-to-br from-amber-50 to-white", "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white"][index % 4]}`}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              Section {index + 1}
                            </p>
                            <h3 className="mt-1 text-lg font-extrabold">
                              {section.section}
                            </h3>
                          </div>
                          <strong className="rounded-full bg-white px-3 py-1.5 text-sm shadow-sm">
                            {section.score} / {section.maximumScore} marks
                          </strong>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {section.accuracy}% accuracy · {section.attempted}{" "}
                          attempted
                        </p>
                        <div className="mt-5 rounded-2xl bg-white/80 p-4">
                          <ResultPie data={section} compact />
                        </div>
                      </article>
                    ))}
                  </div>
                  <div>
                    <h3 className="mb-3 text-lg font-bold">
                      Detailed breakdown
                    </h3>
                    <SectionTable sections={sections} />
                  </div>
                </section>
              )}

              {tab === "answers" && (
                <section aria-label="Answer review" className="mt-7">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
                    Learn from every question
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold">Your answers</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    The correct option is green. For mistakes, your marked
                    option is outlined red and shown beside the result above.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <label className="text-sm font-semibold">
                      Section
                      <select
                        value={sectionFilter}
                        onChange={(event) => {
                          setSectionFilter(event.target.value);
                          setVisibleCount(10);
                        }}
                        className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2">
                        <option value="all">All sections</option>
                        {sections.map((section) => (
                          <option key={section.section} value={section.section}>
                            {section.section}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm font-semibold">
                      Result
                      <select
                        value={answerFilter}
                        onChange={(event) => {
                          setAnswerFilter(event.target.value);
                          setVisibleCount(10);
                        }}
                        className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2">
                        <option value="all">All answers</option>
                        <option value="correct">Correct</option>
                        <option value="incorrect">Incorrect</option>
                        <option value="unanswered">Unanswered</option>
                      </select>
                    </label>
                  </div>
                  <p role="status" className="mt-4 text-sm text-slate-500">
                    Showing {visibleQuestions.length} of{" "}
                    {filteredQuestions.length} matching questions
                  </p>
                  <div className="mt-4 space-y-3">
                    {visibleQuestions.map((item, index) => {
                      const passage = printQuestionParts(item).passage;
                      const previousPassage = index
                        ? printQuestionParts(visibleQuestions[index - 1])
                            .passage
                        : "";
                      return (
                        <AnswerCard
                          key={item.id}
                          item={item}
                          index={questions.indexOf(item)}
                          showPassage={Boolean(
                            passage && passage !== previousPassage,
                          )}
                        />
                      );
                    })}
                    {!filteredQuestions.length && (
                      <p className="rounded-xl bg-white p-6 text-slate-600">
                        No questions match these filters.
                      </p>
                    )}
                  </div>
                  {visibleCount < filteredQuestions.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((count) => count + 10)}
                      className="mt-5 w-full rounded-xl border border-amber-300 bg-white px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-amber-50">
                      Show 10 more questions
                    </button>
                  )}
                </section>
              )}

              {tab === "pdf" && (
                <section
                  aria-label="Answer PDF"
                  className="mt-7 overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm">
                  <div className="grid gap-8 p-6 sm:grid-cols-[1fr_auto] sm:p-9">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
                        Keep a copy
                      </p>
                      <h2 className="mt-2 text-2xl font-extrabold">
                        Your personal answer report
                      </h2>
                      <p className="mt-3 max-w-2xl text-slate-600">
                        Includes your score, section analysis, all{" "}
                        {questions.length} questions, your marked answers, the
                        correct options, and explanations.
                      </p>
                      <button
                        type="button"
                        disabled={!pdfReady}
                        onClick={printPdf}
                        className="mt-6 rounded-xl bg-amber-400 px-5 py-3 font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50">
                        Print / Save as PDF →
                      </button>
                      <p className="mt-3 text-sm text-slate-500">
                        In the print window, choose “Save as PDF” and turn off
                        “Headers and footers”.
                      </p>
                      {!pdfReady && (
                        <p className="mt-3 text-sm font-semibold text-rose-700">
                          Add your full name in{" "}
                          <Link to="/account" className="underline">
                            Account
                          </Link>{" "}
                          before creating a watermarked PDF.
                        </p>
                      )}
                    </div>
                    <div
                      aria-hidden="true"
                      className="relative hidden h-48 w-36 rotate-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:block">
                      <div className="h-3 w-16 rounded bg-amber-400" />
                      <div className="mt-5 h-2 w-full rounded bg-slate-200" />
                      <div className="mt-2 h-2 w-3/4 rounded bg-slate-200" />
                      <div className="mt-6 h-16 rounded-lg bg-gradient-to-br from-emerald-100 via-amber-100 to-rose-100" />
                      <div className="mt-3 h-2 w-2/3 rounded bg-slate-200" />
                    </div>
                  </div>
                  <div className="border-t border-amber-100 bg-amber-50 px-6 py-4 text-sm text-amber-950 sm:px-9">
                    This report is generated from your completed attempt. No new
                    attempt is started.
                  </div>
                </section>
              )}
            </>
          )
        )}
      </main>

      {report && (
        <div className="report-print mx-auto max-w-[190mm] px-2 py-3 text-slate-950">
          <div className="report-watermark" aria-hidden="true">
            <div>{studentName}</div>
            <div>{studentEmail}</div>
          </div>
          <header className="print-cover-top">
            <p className="print-cover-kicker">
              PERFORMANCE REPORT &amp; ANSWER KEY
            </p>
            <h1 className="print-cover-title">{pdfTitle}</h1>
            <p className="print-cover-date">
              <strong>Test taken:</strong> {formatDateTime(testStartedAt)}
            </p>
          </header>
          <div className="print-score-grid">
            <div className="print-score-box">
              <span className="print-score-label">Net score</span>
              <span className="print-score-number">
                {report.score} / {report.maximumScore}
              </span>
              <span className="print-score-sub">Includes negative marking</span>
            </div>
            <div className="print-score-box">
              <span className="print-score-label">Accuracy</span>
              <span className="print-score-number">{report.accuracy}%</span>
              <span className="print-score-sub">
                {report.attempted} of {report.total} attempted
              </span>
            </div>
          </div>
          <div className="print-summary">
            <h2 className="print-summary-title">Answer breakdown</h2>
            <div className="print-summary-layout">
              <ResultPie data={report} compact />
            </div>
          </div>
          <h2 className="print-section-heading">Section performance</h2>
          <PrintSectionTable sections={sections} />
          <section className="report-print-section mt-7">
            <h2 className="print-section-heading">
              Questions &amp; explanations
            </h2>
            <div>
              {questions.map((item, index) => {
                const passage = printQuestionParts(item).passage;
                const previousPassage = index
                  ? printQuestionParts(questions[index - 1]).passage
                  : "";
                return (
                  <PrintAnswerCard
                    key={item.id}
                    item={item}
                    index={index}
                    showPassage={Boolean(
                      passage && passage !== previousPassage,
                    )}
                  />
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
