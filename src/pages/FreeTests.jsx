import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  Clock3,
  LockKeyhole,
  Search,
  X,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";
import TierPayment from "./TierPayment";
import PassArtwork from "../components/PassArtwork";
import { LOCAL_CATALOG } from "../data/localCatalog";

const CHSL_SUBJECTS = [
  { name: "English", slug: "english" },
  { name: "Reasoning", slug: "reasoning" },
  { name: "Quantitative Aptitude", slug: "quant" },
  { name: "General Awareness", slug: "ga" },
];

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
  onPaidSelect,
}) {
  return (
    <section className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="bg-gradient-to-r from-slate-950 to-slate-800 px-6 py-6 text-white sm:px-8">
        <h2 className="text-2xl font-extrabold">{title}</h2>
        <p className="mt-1 text-sm text-slate-200">{description}</p>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((test) => {
          const free = test.access_type === "free";
          const playable = free
            ? available.has(test.id)
            : Boolean(test.is_published && hasPaidAccess);
          const localPreview =
            import.meta.env.DEV && test.id === "chsl-full-free-1";

          return (
            <div
              key={test.id}
              className="flex flex-col gap-4 px-6 py-5 transition hover:bg-amber-50/50 dark:hover:bg-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-950 dark:text-white">
                    {test.title}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      free
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200"
                    }`}>
                    {free
                      ? "FREE"
                      : test.is_published
                        ? "PAID"
                        : "PAID · PLANNED"}
                  </span>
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

              {playable || localPreview ? (
                <Link
                  to={localPreview ? "/test/preview" : `/test/${test.id}`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 font-bold text-slate-950 hover:bg-amber-300">
                  {localPreview
                    ? "Preview layout"
                    : free
                      ? "Start free test"
                      : "Open paid test"}
                </Link>
              ) : !passEligible ? (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 px-5 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Checkout not available
                </span>
              ) : free || (!test.is_published && hasPaidAccess) ? (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 px-5 text-sm font-bold text-amber-800 dark:bg-slate-800 dark:text-amber-300">
                  Questions being prepared
                </span>
              ) : accessPending ? (
                <span className="text-sm text-slate-500">
                  Checking access...
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPaidSelect(test)}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#d8cee7] bg-[#f8f5fc] px-5 font-bold text-[#4b3f67] transition hover:border-[#ad99cb] hover:bg-[#eee8f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7764a4] dark:border-slate-600 dark:bg-slate-800 dark:text-white">
                  <LockKeyhole size={16} />
                  Unlock paid tests
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function FreeTests() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;

  const [catalog, setCatalog] = useState(
    import.meta.env.DEV ? LOCAL_CATALOG : { exams: [], tiers: [] },
  );
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(!import.meta.env.DEV);
  const [chslSummary, setChslSummary] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [examId, setExamId] = useState("");
  const [tierId, setTierId] = useState("");
  const [tierData, setTierData] = useState({ tierId: "", tests: [] });
  const [tierLoading, setTierLoading] = useState(false);
  const [tierError, setTierError] = useState("");
  const [available, setAvailable] = useState(new Set());
  const [availabilityError, setAvailabilityError] = useState("");
  const [testTab, setTestTab] = useState("full");
  const [selectedPaid, setSelectedPaid] = useState(null);
  const [dialogStep, setDialogStep] = useState("unlock");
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
          setCatalogError(error.message || "Could not load the exam catalog.");
        }
      } finally {
        if (!controller.signal.aborted) setCatalogLoading(false);
      }
    }

    loadCatalog();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const chslTier = catalog.tiers.find(
      (tier) => tier.id === "ssc-chsl-tier-1" && tier.exam_id === "ssc-chsl",
    );
    if (!chslTier) return undefined;

    if (import.meta.env.DEV) {
      setChslSummary({
        tierId: chslTier.id,
        total: LOCAL_CHSL_TESTS.length,
        full: LOCAL_CHSL_TESTS.filter((test) => test.test_type === "full")
          .length,
        subject: LOCAL_CHSL_TESTS.filter((test) => test.test_type === "subject")
          .length,
        freeReady: null,
      });
      return undefined;
    }

    const controller = new AbortController();

    async function loadSummary() {
      try {
        const tierIdParam = encodeURIComponent(chslTier.id);
        const [tierResponse, freeResponse] = await Promise.all([
          fetch(`/api/tier-tests?tierId=${tierIdParam}`, {
            cache: "no-store",
            signal: controller.signal,
          }),
          fetch(`/api/test?action=free-tests&tierId=${tierIdParam}`, {
            cache: "no-store",
            signal: controller.signal,
          }),
        ]);

        if (!tierResponse.ok || !freeResponse.ok) return;

        const [tierResult, freeResult] = await Promise.all([
          tierResponse.json(),
          freeResponse.json(),
        ]);

        if (
          !Array.isArray(tierResult.tests) ||
          !Array.isArray(freeResult.tests)
        ) {
          return;
        }

        if (!controller.signal.aborted) {
          setChslSummary({
            tierId: chslTier.id,
            total: tierResult.tests.length,
            full: tierResult.tests.filter((test) => test.test_type === "full")
              .length,
            subject: tierResult.tests.filter(
              (test) => test.test_type === "subject",
            ).length,
            freeReady: freeResult.tests.length,
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Could not load SSC CHSL card details:", error);
        }
      }
    }

    loadSummary();
    return () => controller.abort();
  }, [catalog.tiers]);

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
  }, [selectedPaid, dialogStep]);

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
    .filter((tier) => tier.exam_id === examId)
    .sort((a, b) => a.display_order - b.display_order);

  const categories = [
    ...new Set(catalog.exams.map((exam) => exam.category)),
  ].filter(Boolean);

  const filteredExams = catalog.exams.filter((exam) => {
    const matchesCategory =
      activeCategory === "All" || exam.category === activeCategory;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !query ||
      String(exam.name || "")
        .toLowerCase()
        .includes(query) ||
      String(exam.category || "")
        .toLowerCase()
        .includes(query);

    return matchesCategory && matchesSearch;
  });

  // Ignore results from a previously selected tier while the new one loads.
  const tests = tierData.tierId === tierId ? tierData.tests : [];
  const hasPaidAccess =
    tierAccess.tierId === tierId && tierAccess.hasAccess && Boolean(userId);
  const passEligible = ["ssc-chsl-tier-1", "ssc-chsl-tier-2"].includes(tierId);
  const passPricePaise = tierAccess.tierId === tierId && Number.isInteger(tierAccess.pricePaise)
    ? tierAccess.pricePaise
    : catalog.chslPass?.pricePaise;
  const fullTests = tests.filter((test) => test.test_type === "full");
  const subjectTests = tests.filter((test) => test.test_type === "subject");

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
    { id: "full", label: "Full-length", count: fullTests.length },
    ...subjectNames.map((name) => ({
      id: name,
      label: name,
      count: subjectTests.filter((test) => test.subject === name).length,
    })),
  ];

  const selectedTestRows =
    activeTestTab === "full"
      ? fullTests
      : subjectTests.filter((test) => test.subject === activeTestTab);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fd] text-slate-900 dark:bg-slate-950 dark:text-white">
      <Header />

      <main
        className={`mx-auto w-full flex-1 px-5 py-12 sm:px-6 ${
          selectedTier ? "max-w-5xl" : "max-w-6xl"
        }`}>
        <p className="font-extrabold uppercase tracking-[.18em] text-amber-600">
          ExamByte Test Series
        </p>

        {examId && (
          <button
            type="button"
            onClick={() => {
              if (tierId && examTiers.length > 1) {
                setTierId("");
              } else {
                setTierId("");
                setExamId("");
              }
            }}
            className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline dark:text-blue-300">
            <ChevronLeft size={17} />
            {tierId && examTiers.length > 1 ? "Back to tiers" : "Back to exams"}
          </button>
        )}

        <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">
          {selectedTier
            ? `${selectedExam.name} · ${selectedTier.name}`
            : selectedExam
              ? `Choose a tier for ${selectedExam.name}`
              : "Choose your exam"}
        </h1>

        <p className="mt-4 max-w-3xl text-lg text-slate-600 dark:text-slate-300">
          {selectedTier
            ? "Choose a full-length or subject-wise practice test."
            : selectedExam
              ? "Select a tier to see its mock tests."
              : "Explore SSC CHSL practice tests. We show which mocks are ready before you begin."}
        </p>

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
          <section className="mt-10" aria-label="Browse exam series">
            <div className="relative max-w-xl">
              <Search
                size={20}
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <label htmlFor="exam-search" className="sr-only">
                Search exam series
              </label>
              <input
                id="exam-search"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search exam series"
                className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-4 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:ring-2 focus:ring-amber-200 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-amber-500/30"
              />
            </div>

            {catalogLoading && (
              <p
                role="status"
                className="mt-7 text-slate-600 dark:text-slate-300">
                Loading exam series...
              </p>
            )}

            {!catalogLoading && catalog.exams.length > 0 && (
              <div className="mt-7 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
                <aside className="self-start rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h2 className="px-3 pb-3 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    Categories
                  </h2>
                  <div className="flex gap-2 overflow-x-auto lg:block">
                    {["All", ...categories].map((category) => (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={activeCategory === category}
                        onClick={() => setActiveCategory(category)}
                        className={`shrink-0 rounded-xl px-3 py-3 text-left text-sm font-semibold transition lg:mb-1 lg:block lg:w-full ${
                          activeCategory === category
                            ? "bg-amber-100 text-amber-950 dark:bg-amber-400 dark:text-slate-950"
                            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}>
                        {category === "All" ? "All series" : category}
                      </button>
                    ))}
                  </div>
                </aside>

                <div className="grid auto-rows-max gap-4">
                  {filteredExams.map((exam) => {
                    const tiersForExam = catalog.tiers.filter(
                      (tier) => tier.exam_id === exam.id,
                    );
                    const summary =
                      exam.id === "ssc-chsl" &&
                      chslSummary?.tierId === "ssc-chsl-tier-1"
                        ? chslSummary
                        : null;

                    return (
                      <button
                        key={exam.id}
                        type="button"
                        onClick={() => {
                          setExamId(exam.id);
                          setTierId(
                            tiersForExam.length === 1 ? tiersForExam[0].id : "",
                          );
                        }}
                        className="group overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:border-amber-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex flex-wrap items-start justify-between gap-5 bg-gradient-to-br from-amber-50 via-white to-sky-50 px-6 py-7 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 sm:px-8">
                          <div className="flex items-start gap-5">
                            <span
                              aria-hidden="true"
                              className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 border-amber-400 bg-slate-950 text-amber-300 shadow-md">
                              <span className="text-[10px] font-extrabold tracking-[.25em]">
                                SSC
                              </span>
                              <span className="text-base font-black leading-tight">
                                CHSL
                              </span>
                            </span>
                            <div>
                              <span className="text-xs font-extrabold uppercase tracking-widest text-amber-700 dark:text-amber-300">
                                {exam.category} test series
                              </span>
                              <h2 className="mt-2 text-2xl font-extrabold text-slate-950 dark:text-white sm:text-3xl">
                                {exam.name}
                              </h2>
                              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                                Full-length and subject-wise practice. See
                                exactly which tests are ready before you begin.
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full border border-amber-200 bg-white px-4 py-1.5 text-xs font-extrabold text-amber-900 dark:border-amber-400/40 dark:bg-slate-800 dark:text-amber-300">
                            {tiersForExam.length === 1
                              ? tiersForExam[0].name
                              : `${tiersForExam.length} tiers listed`}
                          </span>
                        </div>

                        {summary ? (
                          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 px-6 py-6 dark:border-slate-700 sm:grid-cols-4 sm:px-8">
                            {[
                              [summary.total, "test titles listed"],
                              [summary.full, "full-length mocks"],
                              [summary.subject, "subject-wise tests"],
                              [
                                import.meta.env.DEV
                                  ? "Sample"
                                  : summary.freeReady,
                                import.meta.env.DEV
                                  ? "local layout preview"
                                  : "free tests ready",
                              ],
                            ].map(([value, label]) => (
                              <span
                                key={label}
                                className="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800">
                                <span className="block text-xl font-extrabold text-slate-950 dark:text-white">
                                  {value}
                                </span>
                                <span className="mt-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                                  {label}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="border-t border-slate-100 px-6 py-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300 sm:px-8">
                            Open this series to check current test availability.
                          </p>
                        )}

                        <span className="flex items-center justify-between border-t border-slate-100 px-6 py-5 text-sm font-extrabold text-amber-700 dark:border-slate-700 dark:text-amber-300 sm:px-8">
                          Explore{" "}
                          {tiersForExam.length === 1
                            ? tiersForExam[0].name
                            : "tiers"}{" "}
                          tests
                          <ArrowRight
                            size={19}
                            aria-hidden="true"
                            className="transition group-hover:translate-x-1"
                          />
                        </span>
                      </button>
                    );
                  })}

                  {filteredExams.length === 0 && (
                    <p className="rounded-3xl border border-slate-200 bg-white p-8 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      No exam series match your search.
                    </p>
                  )}
                </div>
              </div>
            )}

            {!catalogLoading && !catalogError && catalog.exams.length === 0 && (
              <p className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                No exam series are listed yet.
              </p>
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
                className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-amber-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                <span className="block text-xl font-extrabold">
                  {tier.name}
                </span>
                <span className="mt-2 block text-sm text-slate-500 dark:text-slate-300">
                  View tests
                </span>
              </button>
            ))}

            {examTiers.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                Tier details for this exam are being prepared.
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
                <div className="mt-7 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-slate-950">
                    <strong className="text-2xl">{fullTests.length}</strong>
                    <p className="text-sm">full-length tests listed</p>
                  </div>
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-slate-950">
                    <strong className="text-2xl">{subjectTests.length}</strong>
                    <p className="text-sm">subject tests listed</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-slate-950">
                    <strong className="text-2xl">{tests.length}</strong>
                    <p className="text-sm">test titles listed</p>
                  </div>
                </div>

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
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                            activeTestTab === tab.id
                              ? "bg-white/20 text-white dark:bg-slate-950/10 dark:text-slate-950"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                          }`}>
                          {tab.count}
                        </span>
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
                      ? "Complete mock tests for this tier"
                      : "Focused practice for this subject"
                  }
                  rows={selectedTestRows}
                  available={available}
                  hasPaidAccess={hasPaidAccess}
                  passEligible={passEligible}
                  accessPending={authLoading || accessPending}
                  onPaidSelect={(test) => {
                    priorFocusRef.current = document.activeElement;
                    setDialogStep("unlock");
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
          {dialogStep === "unlock" ? (
            <div role="dialog" aria-modal="true" aria-labelledby="unlock-title"
              aria-describedby="unlock-description"
              className="relative max-h-[92dvh] w-full max-w-[820px] overflow-y-auto rounded-[26px] border border-[#e9dfc9] border-t-4 border-t-[#f4c84a] bg-[#fffefb] text-[#302a37] shadow-[0_34px_90px_-18px_rgba(30,26,38,0.34)]">
              <button data-dialog-focus type="button" onClick={closePaidDialog} aria-label="Close pass details"
                className="absolute right-5 top-5 z-10 rounded-full border border-[#e7e0d6] bg-white p-2 text-[#665e69] shadow-sm transition hover:bg-[#fff8e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
                <X size={18} />
              </button>
              <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
                <aside className="relative flex min-h-28 flex-col overflow-hidden bg-gradient-to-br from-[#ffe08a] via-[#f7e6cb] to-[#e9e3f1] px-6 py-6 md:min-h-[450px] md:p-8">
                  <div className="relative z-10 flex items-center gap-3">
                    <img src="/exambyte-logo.webp" alt="" className="h-11 w-11 rounded-full border border-[#e9be56] bg-[#ffcd38] object-cover" />
                    <span className="text-lg font-extrabold tracking-tight">ExamByte</span>
                  </div>
                  <div className="relative hidden flex-1 items-center justify-center md:flex"><PassArtwork /></div>
                  <div aria-hidden="true" className="relative hidden gap-1.5 md:flex">
                    <span className="h-1.5 w-10 rounded-full bg-[#5b4664]" />
                    <span className="h-1.5 w-5 rounded-full bg-white/70" />
                  </div>
                </aside>
                <section className="flex flex-col px-6 pb-8 pt-10 sm:px-10 md:min-h-[450px] md:py-12">
                  <h2 id="unlock-title" className="max-w-md pr-8 text-[29px] font-extrabold leading-[1.14] tracking-tight sm:text-[36px]">SSC CHSL Tier I + Tier II</h2>
                  <div aria-hidden="true" className="mt-5 h-1.5 w-14 rounded-full bg-[#f2c64c]" />
                  <div className="mt-9 flex items-center justify-between gap-5 rounded-2xl border border-[#ebdcbb] border-l-4 border-l-[#f1c348] bg-gradient-to-r from-[#fff8e6] to-[#fffdf7] px-5 py-5 shadow-[0_10px_26px_rgba(113,82,47,0.07)]">
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#5d4b68] shadow-sm"><LockKeyhole size={22} /></span>
                    <strong className="text-[30px] leading-none tracking-tight">{Number.isInteger(passPricePaise) ? "₹" + (passPricePaise / 100).toLocaleString("en-IN") : "Price at checkout"}</strong>
                  </div>
                  <p id="unlock-description" className="mt-6 flex items-start gap-2.5 text-sm leading-6 text-[#685d70]"><span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#e8b93a]" />Paid Tier I and Tier II mocks are included. Tier II tests are not available yet.</p>
                  <button type="button" onClick={() => setDialogStep("checkout")}
                    className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl border border-[#e1ae29] bg-[#ffd34f] px-5 py-3 font-extrabold text-[#302a37] shadow-[0_8px_20px_rgba(187,136,35,0.20)] transition hover:-translate-y-0.5 hover:bg-[#ffdf78] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b6aa3] md:mt-auto">
                    Continue <ArrowRight size={19} />
                  </button>
                </section>
              </div>
            </div>
          ) : (
            <TierPayment
              asDialog
              tierIdOverride={tierId}
              onBack={() => setDialogStep("unlock")}
              onClose={closePaidDialog}
            />
          )}
        </div>
      )}
    </div>
  );
}
