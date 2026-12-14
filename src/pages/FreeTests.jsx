import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  Clock3,
  LockKeyhole,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";
import TierPayment from "./TierPayment";
import { LOCAL_CATALOG } from "../data/localCatalog";
import { displayTestTitle } from "../lib/testDisplay";
import { summarizeChslPassOffer } from "../lib/chslPassOffer";

const CHSL_SUBJECTS = [
  { name: "English", slug: "english" },
  { name: "Reasoning", slug: "reasoning" },
  { name: "Quantitative Aptitude", slug: "quant" },
  { name: "General Awareness", slug: "ga" },
];

const selectionKey = "exambyte-test-catalog-selection";

function readCatalogSelection() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(selectionKey));
    if (saved && typeof saved.examId === "string" &&
        typeof saved.tierId === "string" && typeof saved.testTab === "string") {
      return saved;
    }
  } catch {
    // Browsers can disable session storage; the catalog still works normally.
  }
  return { examId: "", tierId: "", testTab: "full" };
}

function makeLocalTest(index, subject = null, slug = null) {
  const number = index + 1;
  const free = index === 0;

  return {
    id: subject
      ? `chsl-${slug}-${free ? "free-1" : number}`
      : `chsl-full-${free ? "free-1" : number}`,
    title: subject
      ? `${subject} Test ${String(number).padStart(2, "0")}`
      : `Full-Length Mock ${String(number).padStart(2, "0")}`,
    test_type: subject ? "subject" : "full",
    subject,
    duration_minutes: subject ? 15 : 60,
    display_order: number,
    access_type: free ? "free" : "paid",
    is_published: false,
    marks_per_correct: 2,
    deduction_per_wrong: 0.5,
  };
}

const LOCAL_CHSL_TESTS = [
  ...Array.from({ length: 30 }, (_, index) => makeLocalTest(index)),
  ...CHSL_SUBJECTS.flatMap(({ name, slug }) =>
    Array.from({ length: 10 }, (_, index) => makeLocalTest(index, name, slug)),
  ),
];

function TestTable({
  title,
  description,
  rows,
  available,
  hasPaidAccess,
  accessPending,
  passEligible,
  attemptStatuses,
  attemptsPending,
  attemptsFailed,
  onPaidSelect,
}) {
  return (
    <section className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="bg-gradient-to-r from-slate-950 to-slate-800 px-6 py-6 text-white sm:px-8">
        <h2 className="text-2xl font-extrabold">{title}</h2>
        <p className="mt-1 text-sm text-slate-200">{description}</p>
      </div>

      <div className="grid gap-3 bg-slate-50 p-4 sm:p-6">
        {rows.map((test) => {
          const free = test.access_type === "free";
          const playable = free
            ? available.has(test.id)
            : Boolean(test.is_published && hasPaidAccess);
          const localPreview =
            import.meta.env.DEV && test.id === "chsl-full-free-1";
          const comingSoon = test.test_type === "full" &&
            test.display_order >= 7 && test.display_order <= 10 &&
            !test.is_published;
          const attemptStatus = attemptStatuses[test.id];
          const testLabel = localPreview ? "Preview layout"
            : attemptsPending ? "Checking attempt..."
              : attemptStatus === "completed" ? "View result"
                : attemptStatus === "active" ? "Resume test"
                  : attemptsFailed ? "Open test" : "Start test";

          return (
            <article
              key={test.id}
              className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-amber-300 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-950 dark:text-white">
                    {displayTestTitle(test)}
                  </h3>
                </div>

                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 size={15} />
                    {test.duration_minutes} minutes
                  </span>
                  <span>
                    +{test.marks_per_correct} correct / -
                    {test.deduction_per_wrong} wrong
                  </span>
                </div>
              </div>

              {comingSoon ? (
                <button type="button" disabled
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-5 text-sm font-bold text-amber-800 disabled:cursor-not-allowed sm:min-w-40">
                  Coming soon
                </button>
              ) : playable || localPreview ? (
                <Link
                  to={localPreview ? "/test/preview" : attemptStatus === "completed" ? `/test/${test.id}/report` : `/test/${test.id}`}
                  aria-disabled={attemptsPending && !localPreview ? true : undefined}
                  onClick={attemptsPending && !localPreview ? (event) => event.preventDefault() : undefined}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 font-bold text-slate-950 hover:bg-amber-300 aria-disabled:cursor-wait aria-disabled:opacity-60 sm:min-w-40">
                  {testLabel}
                </Link>
              ) : !test.is_published || free ? (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 px-5 text-sm font-bold text-amber-800 dark:bg-slate-800 dark:text-amber-300">
                  Questions being prepared
                </span>
              ) : accessPending ? (
                <span className="text-sm text-slate-500">
                  Checking access...
                </span>
              ) : !passEligible ? (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 px-5 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Checkout not available
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPaidSelect(test)}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#d8cee7] bg-[#f8f5fc] px-5 font-bold text-[#4b3f67] transition hover:border-[#ad99cb] hover:bg-[#eee8f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7764a4] dark:border-slate-600 dark:bg-slate-800 dark:text-white">
                  <LockKeyhole size={16} />
                  Unlock test
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function FreeTests() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [initialSelection] = useState(readCatalogSelection);

  const [catalog, setCatalog] = useState(
    import.meta.env.DEV ? LOCAL_CATALOG : { exams: [], tiers: [] },
  );
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(!import.meta.env.DEV);
  const [examId, setExamId] = useState(initialSelection.examId);
  const [tierId, setTierId] = useState(initialSelection.tierId);
  const [tierData, setTierData] = useState({ tierId: "", tests: [] });
  const [tierLoading, setTierLoading] = useState(false);
  const [tierError, setTierError] = useState("");
  const [available, setAvailable] = useState(new Set());
  const [availabilityError, setAvailabilityError] = useState("");
  const [attemptState, setAttemptState] = useState({
    tierId: "", userId: "", items: {}, failed: false,
  });
  const [testTab, setTestTab] = useState(initialSelection.testTab);
  const [selectedPaid, setSelectedPaid] = useState(null);
  const dialogHostRef = useRef(null);
  const priorFocusRef = useRef(null);
  const [tierAccess, setTierAccess] = useState({
    tierId: "",
    hasAccess: false,
    pricePaise: null,
  });
  const [accessPending, setAccessPending] = useState(false);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    try {
      if (examId) {
        sessionStorage.setItem(selectionKey, JSON.stringify({ examId, tierId, testTab }));
      } else {
        sessionStorage.removeItem(selectionKey);
      }
    } catch {
      // Navigation still works if session storage is unavailable.
    }
  }, [examId, tierId, testTab]);

  useEffect(() => {
    if (!tierId || !userId || import.meta.env.DEV) return undefined;

    const controller = new AbortController();
    setTierAccess({ tierId: "", hasAccess: false, pricePaise: null });
    setAccessPending(true);
    setAccessError("");

    async function checkAccess() {
      try {
        const response = await authFetch(
          `/api/tier-access?tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not check tier access.");
        }

        if (!controller.signal.aborted) {
          setTierAccess({ tierId, hasAccess: data.hasAccess === true, pricePaise: data.pricePaise });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setAccessError(error.message || "Could not check tier access.");
        }
      } finally {
        if (!controller.signal.aborted) setAccessPending(false);
      }
    }

    checkAccess();
    return () => controller.abort();
  }, [tierId, userId]);

  useEffect(() => {
    if (!tierId || !userId || import.meta.env.DEV) return undefined;

    const controller = new AbortController();

    async function loadAttemptStatuses() {
      try {
        const response = await authFetch(
          `/api/test?action=attempt-status&tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.attempts)) {
          throw new Error(data.error || "Could not check your attempts.");
        }
        if (!controller.signal.aborted) {
          setAttemptState({
            tierId, userId, failed: false,
            items: Object.fromEntries(data.attempts.map(({ testId, status }) => [testId, status])),
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setAttemptState({ tierId, userId, items: {}, failed: true });
        }
      }
    }

    loadAttemptStatuses();
    return () => controller.abort();
  }, [tierId, userId]);

  useEffect(() => {
    if (import.meta.env.DEV) return undefined;

    const controller = new AbortController();

    async function loadCatalog() {
      try {
        const response = await fetch("/api/exam-catalog", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();

        if (
          !response.ok ||
          !Array.isArray(data.exams) ||
          !Array.isArray(data.tiers)
        ) {
          throw new Error(data.error || "Could not load the exam catalog.");
        }

        setCatalog(data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setCatalogError("Test series are temporarily unavailable. Please try again later.");
        }
      } finally {
        if (!controller.signal.aborted) setCatalogLoading(false);
      }
    }

    loadCatalog();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!tierId) return undefined;

    if (import.meta.env.DEV) {
      setTierData({
        tierId,
        tests: tierId === "ssc-chsl-tier-1" ? LOCAL_CHSL_TESTS : [],
      });
      setTierError("");
      return undefined;
    }

    const controller = new AbortController();
    setTierLoading(true);
    setTierError("");

    async function loadTierTests() {
      try {
        const response = await fetch(
          `/api/tier-tests?tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();

        if (!response.ok || !Array.isArray(data.tests)) {
          throw new Error(data.error || "Could not load this tier's tests.");
        }

        setTierData({ tierId, tests: data.tests });
      } catch (error) {
        if (!controller.signal.aborted) {
          setTierError(error.message || "Could not load this tier's tests.");
        }
      } finally {
        if (!controller.signal.aborted) setTierLoading(false);
      }
    }

    loadTierTests();
    return () => controller.abort();
  }, [tierId]);

  useEffect(() => {
    if (import.meta.env.DEV || !tierId) return undefined;

    const controller = new AbortController();
    setAvailabilityError("");

    async function loadFreeTests() {
      try {
        const response = await fetch(
          `/api/test?action=free-tests&tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();

        if (!response.ok || !Array.isArray(data.tests)) {
          throw new Error(data.error || "Could not check free tests.");
        }

        setAvailable(new Set(data.tests.map((test) => test.id)));
      } catch (error) {
        if (!controller.signal.aborted) {
          setAvailabilityError(error.message || "Could not check free tests.");
        }
      }
    }

    loadFreeTests();
    return () => controller.abort();
  }, [tierId]);

  useEffect(() => {
    if (!selectedPaid) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setSelectedPaid(null);
        priorFocusRef.current?.focus();
      }
    }

    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = priorOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedPaid]);

  useEffect(() => {
    if (!selectedPaid) return;
    const focusFrame = requestAnimationFrame(() => {
      dialogHostRef.current?.querySelector("[data-dialog-focus]")?.focus();
    });
    return () => cancelAnimationFrame(focusFrame);
  }, [selectedPaid]);

  function closePaidDialog() {
    setSelectedPaid(null);
    priorFocusRef.current?.focus();
  }

  function keepFocusInDialog(event) {
    if (event.key !== "Tab") return;
    const elements = [...(dialogHostRef.current?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]',
    ) || [])].filter((element) => element.getClientRects().length > 0);
    if (!elements.length) return;
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialogHostRef.current.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialogHostRef.current.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  const selectedExam = catalog.exams.find((exam) => exam.id === examId);
  const selectedTier = catalog.tiers.find((tier) => tier.id === tierId);
  const examTiers = catalog.tiers
    .filter((tier) => tier.exam_id === examId && tier.id === "ssc-chsl-tier-1")
    .sort((a, b) => a.display_order - b.display_order);

  // Ignore results from a previously selected tier while the new one loads.
  const allTests = tierData.tierId === tierId ? tierData.tests : [];
  const tests = allTests.filter((test) => {
    if (tierId === "ssc-chsl-tier-1" && test.test_type === "full") {
      // Show only mocks 1–10; unpublished mocks 7–10 are visible as coming soon.
      return test.display_order <= 10 &&
        (import.meta.env.DEV || test.is_published || test.display_order >= 7);
    }
    return import.meta.env.DEV || test.is_published;
  });
  const hasPaidAccess =
    tierAccess.tierId === tierId && tierAccess.hasAccess && Boolean(userId);
  const attemptsPending = Boolean(userId && !import.meta.env.DEV &&
    (attemptState.tierId !== tierId || attemptState.userId !== userId));
  const attemptStatuses = userId && attemptState.tierId === tierId &&
    attemptState.userId === userId ? attemptState.items : {};
  const passEligible = tierId === "ssc-chsl-tier-1";
  const fullTests = tests.filter((test) => test.test_type === "full");
  const subjectTests = tests.filter((test) => test.test_type === "subject");
  const offerSummary = tierId === "ssc-chsl-tier-1"
    ? summarizeChslPassOffer(tests) : null;

  const subjectNames = [...new Set(subjectTests.map((test) => test.subject))]
    .filter(Boolean)
    .sort((a, b) => {
      if (examId === "ssc-chsl") {
        const order = CHSL_SUBJECTS.map((item) => item.name);
        return order.indexOf(a) - order.indexOf(b);
      }
      return a.localeCompare(b);
    });

  const activeTestTab =
    testTab === "full" || subjectNames.includes(testTab) ? testTab : "full";

  const testTabs = [
    { id: "full", label: "Full-length" },
    ...subjectNames.map((name) => ({
      id: name,
      label: name,
    })),
  ];

  const selectedTestRows =
    activeTestTab === "full"
      ? fullTests
      : subjectTests.filter((test) => test.subject === activeTestTab);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fd] text-slate-900 dark:bg-slate-950 dark:text-white">
      <Header forceLight />

      <main
        className={`mx-auto w-full flex-1 px-5 py-12 sm:px-6 ${
          selectedTier ? "max-w-5xl" : "max-w-6xl"
        }`}>
        {examId && (
          <button
            type="button"
            onClick={() => {
              if (tierId) setTierId("");
              else setExamId("");
            }}
            className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline dark:text-blue-300">
            <ChevronLeft size={17} />
            {tierId ? "Back to tiers" : "Back to test series"}
          </button>
        )}

        <div className="mx-auto max-w-3xl text-center">
          {selectedExam && (
            <img
              src="/images/ssc-emblem.png"
              alt="Staff Selection Commission emblem"
              className="mx-auto h-20 w-20 rounded-full border border-amber-200 bg-white object-contain p-1 shadow-sm"
            />
          )}
          <p className="mt-4 font-extrabold uppercase tracking-[.18em] text-amber-700">
            ExamByte Test Series
          </p>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">
            {selectedTier ? "SSC CHSL - Tier I" : selectedExam ? "SSC CHSL" : "Test series"}
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            {selectedTier
              ? "Choose a full-length or subject-wise practice test."
              : selectedExam
                ? "Choose a tier to explore its tests."
                : "Explore SSC CHSL full-length mocks and subject practice."}
          </p>
        </div>

        {import.meta.env.DEV && (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            Local layout preview. CHSL test rows are sample data here. Only the
            Tier I sample layout can be opened locally; nothing is published.
          </p>
        )}

        {catalogError && (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 p-4 text-red-900">
            {catalogError}
          </p>
        )}

        {!selectedExam && (
          <section className="mt-10" aria-label="SSC CHSL test series">
            {catalogLoading && <p role="status" className="text-center text-slate-600">Loading test series...</p>}
            {!catalogLoading && catalog.exams.some((exam) => exam.id === "ssc-chsl") && (
              <button
                type="button"
                onClick={() => {
                  setExamId("ssc-chsl");
                  setTierId("");
                }}
                className="group block w-full overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-amber-400 hover:shadow-lg">
                <div className="flex flex-wrap items-center gap-5 bg-gradient-to-br from-amber-50 via-white to-sky-50 px-6 py-8 sm:px-8">
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-white p-1 shadow-md">
                    <img src="/images/ssc-emblem.png" alt="Staff Selection Commission emblem" className="h-full w-full object-contain" />
                  </span>
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-widest text-amber-700">SSC test series</span>
                    <h2 className="mt-1 text-3xl font-extrabold text-slate-950">SSC CHSL</h2>
                    <p className="mt-2 text-sm text-slate-600">Full-length mocks and subject-wise practice for Tier I.</p>
                  </div>
                </div>
                <div className="grid gap-3 border-t border-slate-100 px-6 py-6 sm:grid-cols-2 sm:px-8">
                  <span className="rounded-2xl bg-slate-50 px-4 py-3">
                    <strong className="block text-sm text-slate-950">Practise under exam-style time limits</strong>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">Get used to answering questions within the time available.</span>
                  </span>
                  <span className="rounded-2xl bg-slate-50 px-4 py-3">
                    <strong className="block text-sm text-slate-950">Find your weak subjects</strong>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">See which sections need more attention after each mock.</span>
                  </span>
                </div>
                <span className="flex items-center justify-between border-t border-slate-100 px-6 py-5 text-sm font-extrabold text-amber-700 sm:px-8">
                  Explore SSC CHSL tiers
                  <ArrowRight size={19} aria-hidden="true" className="transition group-hover:translate-x-1" />
                </span>
              </button>
            )}
            {!catalogLoading && !catalogError && !catalog.exams.some((exam) => exam.id === "ssc-chsl") && (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">No test series is listed yet.</p>
            )}
          </section>
        )}

        {selectedExam && !selectedTier && (
          <section className="mt-9 grid gap-4 sm:grid-cols-2">
            {examTiers.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setTierId(tier.id)}
                className="rounded-2xl border border-amber-200 bg-white p-6 text-left shadow-sm transition hover:border-amber-400 hover:shadow-md">
                <span className="block text-xl font-extrabold">Tier I</span>
                <span className="mt-2 block text-sm text-slate-600">Free practice and paid full-length and subject tests.</span>
                <span className="mt-5 block font-bold text-amber-700">View Tier I tests →</span>
              </button>
            ))}

            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-left">
              <h2 className="text-xl font-extrabold text-slate-700">Tier II</h2>
              <span className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">Coming soon</span>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                Tier II tests and pricing will be announced separately.
              </p>
            </article>

            {examTiers.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                Tier I tests are being prepared.
              </p>
            )}
          </section>
        )}

        {selectedTier && (
          <>
            {tierLoading && (
              <p role="status" className="mt-8">
                Loading tests...
              </p>
            )}

            {tierError && (
              <p
                role="alert"
                className="mt-8 rounded-xl bg-red-50 p-4 text-red-900">
                {tierError}
              </p>
            )}

            {!tierLoading && !tierError && tests.length === 0 && (
              <div className="mt-9 rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
                <h2 className="text-2xl font-extrabold">
                  Tests being prepared
                </h2>
                <p className="mt-2 text-slate-600 dark:text-slate-300">
                  There are no mock tests for this tier yet.
                </p>
              </div>
            )}

            {tests.length > 0 && !tierLoading && (
              <>
                {availabilityError && (
                  <p
                    role="status"
                    className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-900">
                    {availabilityError} Free tests are unavailable right now.
                  </p>
                )}

                {accessError && (
                  <p
                    role="status"
                    className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-900">
                    {accessError} Paid test access could not be confirmed.
                  </p>
                )}

                <div className="mt-8">
                  <h2
                    id="test-category-label"
                    className="text-sm font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-300">
                    Browse by test type
                  </h2>

                  <div
                    role="group"
                    aria-labelledby="test-category-label"
                    className="mt-4 flex gap-2 overflow-x-auto pb-2">
                    {testTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={activeTestTab === tab.id}
                        onClick={() => setTestTab(tab.id)}
                        className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
                          activeTestTab === tab.id
                            ? "bg-slate-950 text-white shadow-sm dark:bg-amber-400 dark:text-slate-950"
                            : "border border-slate-200 bg-white text-slate-700 hover:border-amber-400 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        }`}>
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <TestTable
                  title={
                    activeTestTab === "full"
                      ? "Full-length tests"
                      : `${activeTestTab} tests`
                  }
                  description={
                    activeTestTab === "full"
                      ? offerSummary
                        ? `${offerSummary.freeMocksAvailable + offerSummary.paidMocksAvailable} full-length mocks available${offerSummary.comingSoonMockNumbers.length ? ` · ${offerSummary.comingSoonMockNumbers.length} coming soon` : ""}`
                        : "Complete mock tests for this tier"
                      : "Focused practice for this subject"
                  }
                  rows={selectedTestRows}
                  available={available}
                  attemptStatuses={attemptStatuses}
                  attemptsPending={attemptsPending}
                  attemptsFailed={Boolean(attemptState.failed &&
                    attemptState.tierId === tierId && attemptState.userId === userId)}
                  hasPaidAccess={hasPaidAccess}
                  passEligible={passEligible}
                  accessPending={authLoading || accessPending}
                  onPaidSelect={(test) => {
                    priorFocusRef.current = document.activeElement;
                    setSelectedPaid(test);
                  }}
                />
              </>
            )}
          </>
        )}
      </main>

      <Footer />

      {selectedPaid && (
        <div
          ref={dialogHostRef}
          onKeyDown={keepFocusInDialog}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#272637]/55 p-3 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePaidDialog();
            }
          }}>
          <TierPayment
            asDialog
            tierIdOverride={tierId}
            onBack={closePaidDialog}
            onClose={closePaidDialog}
          />
        </div>
      )}
    </div>
  );
}
