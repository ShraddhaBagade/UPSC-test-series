import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { authFetch } from "../lib/authFetch";

export default function TestReport() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const showAnswers = params.get("view") === "solutions";
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const resume = await authFetch("/api/test?action=resume-free-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ testId: id }),
        });
        const attempt = await resume.json();
        if (!resume.ok || attempt.testId !== id) {
          throw new Error(attempt.error || "No attempt was found for this test.");
        }
        const response = await authFetch("/api/test?action=submit-free-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId: attempt.attemptId }),
        });
        const data = await response.json();
        if (!response.ok || data.testId !== id || !Array.isArray(data.review)) {
          throw new Error(data.error || "The result is not available yet.");
        }
        if (active) setReport(data);
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load the report.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  const sections = report
    ? [...new Set(report.review.map((question) => question.section))] : [];

  return (
    <div className="report-shell min-h-screen bg-slate-100 px-4 py-8 text-slate-950 sm:px-8">
      <style>{`
        @page { size: A4; margin: 16mm 14mm; }
        @media print {
          html, body { background: white !important; color: black !important; }
          .no-print { display: none !important; }
          .report-shell { padding: 0 !important; background: white !important; }
          .report-page { max-width: none !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; }
          .report-question { break-inside: avoid; page-break-inside: avoid; }
          .report-section { break-before: page; page-break-before: always; }
          .report-section:first-of-type { break-before: auto; page-break-before: auto; }
        }
      `}</style>
      <div className="no-print mx-auto mb-6 flex max-w-4xl flex-wrap items-center gap-3">
        <Link to={`/test/${encodeURIComponent(id)}`} className="text-sm font-semibold text-blue-700 hover:underline">
          Back to result
        </Link>
        {report && (
          <>
            <button type="button" onClick={() => setParams({ view: "questions" })}
              aria-pressed={!showAnswers}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${!showAnswers ? "bg-slate-950 text-white" : "bg-white"}`}>
              Question paper
            </button>
            <button type="button" onClick={() => setParams({ view: "solutions" })}
              aria-pressed={showAnswers}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${showAnswers ? "bg-slate-950 text-white" : "bg-white"}`}>
              Answer key & analysis
            </button>
            <button type="button" onClick={() => window.print()}
              className="ml-auto rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold">
              Print / Save as PDF
            </button>
          </>
        )}
      </div>

      <main className="report-page mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        {loading ? <p role="status">Loading your completed attempt...</p> :
          error ? <p role="alert">{error}</p> : report && (
            <>
              <header className="border-b-2 border-amber-400 pb-5">
                <p className="text-xl font-extrabold text-amber-700">ExamByte</p>
                <h1 className="mt-2 text-2xl font-bold">{report.title}</h1>
                <p className="mt-1 text-sm text-slate-600">
                  {showAnswers ? "Answer key, explanations and attempt analysis" : "Question paper"}
                  {" · "}{report.total} questions
                </p>
              </header>

              {showAnswers && (
                <section className="mt-6 rounded-lg border border-slate-200 p-4">
                  <h2 className="text-lg font-bold">Your performance</h2>
                  <p className="mt-2">
                    {report.score} / {report.maximumScore} marks · {report.accuracy}% accuracy
                    {" · "}{report.attempted} attempted · {report.correct} correct
                    {" · "}{report.incorrect} incorrect · {report.unanswered} unanswered
                  </p>
                  <div className="mt-3 space-y-1 text-sm">
                    {report.sections.map((section) => (
                      <p key={section.section}>
                        <strong>{section.section}:</strong> {section.score}/{section.maximumScore} marks,
                        {" "}{section.correct} correct, {section.incorrect} incorrect,
                        {" "}{section.unanswered} unanswered, {section.accuracy}% accuracy
                      </p>
                    ))}
                  </div>
                </section>
              )}

              {sections.map((section) => (
                <section key={section} className="report-section mt-8">
                  <h2 className="border-b border-slate-300 pb-2 text-lg font-extrabold">{section}</h2>
                  {report.review.filter((item) => item.section === section).map((item) => (
                    <article key={item.id} className="report-question border-b border-slate-200 py-5">
                      <h3 className="whitespace-pre-line font-semibold">
                        {item.questionNumber}. {item.prompt}
                      </h3>
                      <ol className="mt-3 grid gap-1 pl-5 text-sm" type="A">
                        {item.options.map((option, index) => <li key={index}>{option}</li>)}
                      </ol>
                      {showAnswers && (
                        <div className="mt-3 rounded-md bg-slate-50 p-3 text-sm">
                          <p><strong>Correct:</strong> {"ABCD"[item.correctIndex]} - {item.options[item.correctIndex]}</p>
                          <p><strong>Your response:</strong> {item.selectedIndex === null
                            ? "Unanswered" : `${"ABCD"[item.selectedIndex]} - ${item.options[item.selectedIndex]}`}</p>
                          <p className="mt-1"><strong>Explanation:</strong> {item.explanation}</p>
                        </div>
                      )}
                    </article>
                  ))}
                </section>
              ))}
              <footer className="mt-8 border-t border-slate-300 pt-3 text-xs text-slate-500">
                ExamByte practice material · Personal use only
              </footer>
            </>
          )}
      </main>
    </div>
  );
}
