import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock3, LockKeyhole, X } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";

const subjects = [
  { label: "English", id: "english" },
  { label: "Quantitative Aptitude", id: "quant" },
  { label: "Reasoning", id: "reasoning" },
  { label: "General Awareness", id: "ga" },
];

function TestTable({ title, description, rows, available, onPaidSelect }) {
  return <section className="mt-10 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div className="bg-gradient-to-r from-slate-950 to-slate-800 px-6 py-6 text-white sm:px-8"><h2 className="text-2xl font-extrabold">{title}</h2><p className="mt-1 text-sm text-slate-200">{description}</p></div>
    <div className="divide-y divide-slate-100 dark:divide-slate-800">{rows.map((row) => {
      const live = row.free && available.has(row.id);
      const localPreview = import.meta.env.DEV && row.id === "chsl-full-free-1";
      return <div key={row.id} className="flex flex-col gap-4 px-6 py-5 transition hover:bg-amber-50/50 dark:hover:bg-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-950 dark:text-white">{row.title}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${row.free ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200"}`}>{row.free ? "FREE" : "PAID"}</span></div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500 dark:text-slate-300"><span className="inline-flex items-center gap-1.5"><BookOpen size={15} />{row.questionCount} questions</span><span className="inline-flex items-center gap-1.5"><Clock3 size={15} />{row.duration} minutes</span><span>+2 correct · −0.5 wrong</span></div></div>
        {live || localPreview ? <Link to={localPreview ? "/test/preview" : `/test/${row.id}`} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 font-bold text-slate-950 hover:bg-amber-300">{localPreview ? "Preview layout" : "Start free test"}</Link>
          : row.free ? <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 px-5 text-sm font-bold text-amber-800 dark:bg-slate-800 dark:text-amber-300">Questions being prepared</span>
            : <button type="button" onClick={() => onPaidSelect(row)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 font-bold text-slate-800 hover:border-amber-400 hover:bg-amber-50 dark:border-slate-600 dark:text-white dark:hover:bg-slate-800"><LockKeyhole size={16} /> View payment options</button>}
      </div>;
    })}</div>
  </section>;
}

export default function FreeTests() {
  const [available, setAvailable] = useState(new Set());
  const [error, setError] = useState("");
  const [selectedPaid, setSelectedPaid] = useState(null);
  const [subject, setSubject] = useState(subjects[0].id);

  useEffect(() => {
    // Vite alone does not serve Vercel functions; retain the local sample preview.
    if (import.meta.env.DEV) return undefined;
    const controller = new AbortController();
    (async () => { try {
      const response = await fetch("/api/free-tests", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("Free-test availability could not be checked.");
      const data = await response.json();
      if (!Array.isArray(data.tests)) throw new Error("Unexpected free-test response.");
      setAvailable(new Set(data.tests.map((test) => test.id)));
    } catch (err) { if (!controller.signal.aborted) setError(err.message || "Could not check free tests."); } })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedPaid) return undefined;
    function closeOnEscape(event) { if (event.key === "Escape") setSelectedPaid(null); }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedPaid]);

  const fullRows = Array.from({ length: 30 }, (_, index) => ({ id: index === 0 ? "chsl-full-free-1" : `chsl-full-${index + 1}`, title: `Full-Length Mock ${String(index + 1).padStart(2, "0")}`, questionCount: 100, duration: 60, free: index === 0 }));
  const selectedSubject = subjects.find((item) => item.id === subject);
  const sectionRows = Array.from({ length: 10 }, (_, index) => ({ id: index === 0 ? `chsl-${subject}-free-1` : `chsl-${subject}-${index + 1}`, title: `${selectedSubject.label} Test ${String(index + 1).padStart(2, "0")}`, questionCount: 25, duration: 15, free: index === 0 }));

  return <div className="flex min-h-screen flex-col bg-[#f8f9fd] text-slate-900 dark:bg-slate-950 dark:text-white">
    <Header />
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-6">
      <p className="font-extrabold uppercase tracking-[.18em] text-amber-600">ExamByte · SSC CHSL</p><h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">Choose your test</h1>
      <p className="mt-4 max-w-3xl text-lg text-slate-600 dark:text-slate-300">30 full-length mocks and 10 tests per subject. Test 01 in each series is free; paid tests unlock only after a verified purchase.</p>
      {import.meta.env.DEV && <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">Local layout preview: Full-Length Mock 01 uses sample questions and cannot be submitted. Other free tests need the live API.</p>}
      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><strong className="text-2xl text-slate-950">30</strong><p className="text-sm text-slate-700">full-length tests</p></div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5"><strong className="text-2xl text-slate-950">4 × 10</strong><p className="text-sm text-slate-700">subject tests</p></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><strong className="text-2xl text-slate-950">5</strong><p className="text-sm text-slate-700">free first tests</p></div>
      </div>
      {error && <p role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error} Free tests will appear once the test API is available.</p>}
      <TestTable title="Full-length tests" description="100 questions · English, Reasoning, Quantitative Aptitude and General Awareness" rows={fullRows} available={available} onPaidSelect={setSelectedPaid} />
      <div className="mt-12"><h2 className="text-3xl font-extrabold">Subject-wise tests</h2><p className="mt-2 text-slate-600 dark:text-slate-300">Choose a subject to see its 10 tests.</p>
        <div role="tablist" aria-label="Choose subject" className="mt-5 flex flex-wrap gap-2">{subjects.map((item) => <button key={item.id} role="tab" aria-selected={subject === item.id} type="button" onClick={() => setSubject(item.id)} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${subject === item.id ? "bg-slate-950 text-white dark:bg-amber-400 dark:text-slate-950" : "border border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"}`}>{item.label}</button>)}</div>
      </div>
      <TestTable title={`${selectedSubject.label} tests`} description="25 questions · 15 minutes per subject test" rows={sectionRows} available={available} onPaidSelect={setSelectedPaid} />
    </main><Footer />
    {selectedPaid && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPaid(null); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="payment-title" className="w-full max-w-md rounded-3xl bg-white p-7 text-slate-950 shadow-2xl">
        <button type="button" onClick={() => setSelectedPaid(null)} aria-label="Close payment options" className="float-right rounded-lg p-2 hover:bg-slate-100"><X size={20} /></button>
        <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">PAID TEST</span><h2 id="payment-title" className="mt-4 text-2xl font-extrabold">Unlock {selectedPaid.title}</h2>
        <p className="mt-3 text-slate-600">Individual-test and series pricing will appear here when secure test checkout is ready. No payment is being collected yet.</p>
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Your existing PDF purchase does not unlock tests. Test purchases will be verified separately before access is granted.</div>
        <button type="button" onClick={() => setSelectedPaid(null)} className="mt-6 w-full rounded-xl bg-slate-950 px-5 py-3 font-bold text-white">Back to tests</button>
      </div>
    </div>}
  </div>;
}
