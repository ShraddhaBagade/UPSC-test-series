import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Clock3, LockKeyhole, X } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";

// Development-only layout data. The deployed catalog reads Supabase.
const LOCAL_GROUPS = {
  SSC: [
    ["ssc-cgl", "SSC CGL"],
    ["ssc-chsl", "SSC CHSL"],
    ["ssc-mts", "SSC MTS & Havaldar"],
    ["ssc-gd", "SSC GD Constable"],
    ["ssc-cpo", "SSC CPO / SI"],
    ["ssc-stenographer", "SSC Stenographer C & D"],
    ["ssc-je", "SSC Junior Engineer"],
    ["ssc-selection-post", "SSC Selection Post"],
    ["ssc-jht", "SSC Combined Hindi Translators"],
  ],
  "Railways & RPF": [
    ["rrb-ntpc-graduate", "RRB NTPC Graduate"],
    ["rrb-ntpc-undergraduate", "RRB NTPC Undergraduate"],
    ["rrb-group-d", "RRB Group D / Level 1"],
    ["rrb-alp", "RRB Assistant Loco Pilot"],
    ["rrb-technician", "RRB Technician"],
    ["rrb-je", "RRB Junior Engineer"],
    ["rrb-paramedical", "RRB Paramedical"],
    ["rrb-ministerial", "RRB Ministerial & Isolated"],
    ["rrb-section-controller", "RRB Section Controller"],
    ["rpf-constable", "RPF Constable"],
    ["rpf-si", "RPF Sub-Inspector"],
  ],
  Banking: [
    ["ibps-po", "IBPS PO"],
    ["ibps-csa", "IBPS Customer Service Associate"],
    ["ibps-so", "IBPS Specialist Officer"],
    ["ibps-rrb-office-assistant", "IBPS RRB Office Assistant"],
    ["ibps-rrb-officer-1", "IBPS RRB Officer Scale I"],
    ["ibps-rrb-officer-2", "IBPS RRB Officer Scale II"],
    ["ibps-rrb-officer-3", "IBPS RRB Officer Scale III"],
    ["sbi-po", "SBI PO"],
    ["sbi-junior-associate", "SBI Junior Associate"],
    ["rbi-assistant", "RBI Assistant"],
    ["rbi-grade-b", "RBI Grade B"],
  ],
  "Insurance & finance": [
    ["lic-aao", "LIC AAO"],
    ["lic-assistant", "LIC Assistant"],
    ["nabard-grade-a", "NABARD Grade A"],
    ["sebi-grade-a", "SEBI Grade A"],
  ],
  "Teaching recruitment": [
    ["kvs-prt", "KVS PRT"],
    ["kvs-tgt", "KVS TGT"],
    ["kvs-pgt", "KVS PGT"],
    ["nvs-recruitment", "NVS Recruitment"],
  ],
  "Defence & technical": [
    ["drdo-ceptam-sta-b", "DRDO CEPTAM STA-B"],
    ["drdo-ceptam-technician-a", "DRDO CEPTAM Technician-A"],
  ],
};

export const LOCAL_CATALOG = {
  exams: Object.entries(LOCAL_GROUPS).flatMap(([category, items]) =>
    items.map(([id, name]) => ({ id, name, category })),
  ),
  tiers: [
    {
      id: "ssc-chsl-tier-1",
      exam_id: "ssc-chsl",
      name: "Tier I",
      display_order: 1,
    },
    {
      id: "ssc-chsl-tier-2",
      exam_id: "ssc-chsl",
      name: "Tier II",
      display_order: 2,
    },
  ],
};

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

function TestTable({ title, description, rows, available, hasPaidAccess, accessPending, onPaidSelect }) {
  return (
    <section className="mt-9 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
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
                    {free ? "FREE" : test.is_published ? "PAID" : "PAID · PLANNED"}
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
                  {localPreview ? "Preview layout" : free ? "Start free test" : "Open paid test"}
                </Link>
              ) : free || (hasPaidAccess && !test.is_published) ? (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 px-5 text-sm font-bold text-amber-800 dark:bg-slate-800 dark:text-amber-300">
                  Questions being prepared
                </span>
              ) : accessPending ? (
                <span className="text-sm text-slate-500">Checking access...</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPaidSelect(test)}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 font-bold text-slate-800 hover:border-amber-400 hover:bg-amber-50 dark:border-slate-600 dark:text-white dark:hover:bg-slate-800">
                  <LockKeyhole size={16} />
                  View payment options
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
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [catalog, setCatalog] = useState(
    import.meta.env.DEV ? LOCAL_CATALOG : { exams: [], tiers: [] },
  );
  const [catalogError, setCatalogError] = useState("");
  const [examId, setExamId] = useState("");
  const [tierId, setTierId] = useState("");
  const [tierData, setTierData] = useState({ tierId: "", tests: [] });
  const [tierLoading, setTierLoading] = useState(false);
  const [tierError, setTierError] = useState("");
  const [available, setAvailable] = useState(new Set());
  const [availabilityError, setAvailabilityError] = useState("");
  const [subject, setSubject] = useState("English");
  const [selectedPaid, setSelectedPaid] = useState(null);
  const [tierAccess, setTierAccess] = useState({ tierId: "", hasAccess: false });
  const [accessPending, setAccessPending] = useState(false);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    if (!tierId || !userId || import.meta.env.DEV) return undefined;
    const controller = new AbortController();
    setTierAccess({ tierId: "", hasAccess: false });
    setAccessPending(true);
    setAccessError("");
    async function checkAccess() {
      try {
        const response = await authFetch(
          `/api/tier-access?tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check tier access.");
        if (!controller.signal.aborted) {
          setTierAccess({ tierId, hasAccess: data.hasAccess === true });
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
    if (import.meta.env.DEV || !tierId) {
      return undefined;
    }

    const controller = new AbortController();
    setAvailabilityError("");

    async function loadFreeTests() {
      try {
        const response = await fetch(`/api/test?action=free-tests&tierId=${encodeURIComponent(tierId)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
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
      if (event.key === "Escape") setSelectedPaid(null);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedPaid]);

  const selectedExam = catalog.exams.find((exam) => exam.id === examId);
  const selectedTier = catalog.tiers.find((tier) => tier.id === tierId);
  const examTiers = catalog.tiers
    .filter((tier) => tier.exam_id === examId)
    .sort((a, b) => a.display_order - b.display_order);
  const categories = [...new Set(catalog.exams.map((exam) => exam.category))];

  // Ignore results from a previously selected tier while the new one loads.
  const tests = tierData.tierId === tierId ? tierData.tests : [];
  const hasPaidAccess = tierAccess.tierId === tierId && tierAccess.hasAccess && Boolean(userId);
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

  const activeSubject = subjectNames.includes(subject)
    ? subject
    : subjectNames[0];
  const selectedSubjectTests = subjectTests.filter(
    (test) => test.subject === activeSubject,
  );
  const freeCount = tests.filter((test) => test.access_type === "free").length;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fd] text-slate-900 dark:bg-slate-950 dark:text-white">
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-6">
        <p className="font-extrabold uppercase tracking-[.18em] text-amber-600">
          ExamByte Test Series
        </p>

        {examId && (
          <button
            type="button"
            onClick={() => {
              if (tierId) setTierId("");
              else setExamId("");
            }}
            className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline dark:text-blue-300">
            <ChevronLeft size={17} />
            {tierId ? "Back to tiers" : "Back to exams"}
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
              : "Find your exam first. Test series will appear as we prepare and verify them."}
        </p>

        {import.meta.env.DEV && (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            Local layout preview. Exam names and CHSL test rows shown here are
            preview data. Only the CHSL Tier I sample test can be previewed
            locally; nothing is published.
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
          <>
            {categories.map((category) => (
              <section key={category} className="mt-10">
                <h2 className="text-2xl font-extrabold">{category}</h2>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {catalog.exams
                    .filter((exam) => exam.category === category)
                    .map((exam) => {
                      const hasTiers = catalog.tiers.some(
                        (tier) => tier.exam_id === exam.id,
                      );

                      return (
                        <button
                          key={exam.id}
                          type="button"
                          onClick={() => {
                            setExamId(exam.id);
                            setTierId("");
                          }}
                          className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-amber-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                          <span className="block text-lg font-bold">
                            {exam.name}
                          </span>
                          <span className="mt-2 block text-sm text-slate-500 dark:text-slate-300">
                            {hasTiers
                              ? "View tiers"
                              : "Tier details being prepared"}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>
            ))}

            {!catalogError && catalog.exams.length === 0 && (
              <p className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">
                No exam series are listed yet.
              </p>
            )}
          </>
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
                    <strong className="text-2xl">{freeCount}</strong>
                    <p className="text-sm">designated free</p>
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
                  <p role="status" className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-900">
                    {accessError} Paid test access could not be confirmed.
                  </p>
                )}

                {fullTests.length > 0 && (
                  <TestTable
                    title="Full-length tests"
                    description="Complete mock tests for this tier"
                    rows={fullTests}
                    available={available}
                    hasPaidAccess={hasPaidAccess}
                    accessPending={authLoading || accessPending || Boolean(accessError)}
                    onPaidSelect={(test) =>
                      navigate(`/tests/payment/${tierId}`, {
                        state: { testTitle: test.title },
                      })
                    }
                  />
                )}

                {subjectNames.length > 0 && (
                  <>
                    <div className="mt-12">
                      <h2 className="text-3xl font-extrabold">
                        Subject-wise tests
                      </h2>
                      <p className="mt-2 text-slate-600 dark:text-slate-300">
                        Choose a subject to see its tests.
                      </p>

                      <div
                        className="mt-5 flex flex-wrap gap-2"
                        aria-label="Choose subject">
                        {subjectNames.map((name) => (
                          <button
                            key={name}
                            type="button"
                            aria-pressed={activeSubject === name}
                            onClick={() => setSubject(name)}
                            className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
                              activeSubject === name
                                ? "bg-slate-950 text-white dark:bg-amber-400 dark:text-slate-950"
                                : "border border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            }`}>
                            {name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <TestTable
                      title={`${activeSubject} tests`}
                      description="Focused practice for this subject"
                      rows={selectedSubjectTests}
                      available={available}
                      hasPaidAccess={hasPaidAccess}
                      accessPending={authLoading || accessPending || Boolean(accessError)}
                      onPaidSelect={(test) =>
                        navigate(`/tests/payment/${tierId}`, {
                          state: { testTitle: test.title },
                        })
                      }
                    />
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>

      <Footer />

      {selectedPaid && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedPaid(null);
            }
          }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-title"
            className="w-full max-w-md rounded-3xl bg-white p-7 text-slate-950 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedPaid(null)}
              aria-label="Close payment options"
              className="float-right rounded-lg p-2 hover:bg-slate-100">
              <X size={20} />
            </button>

            <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
              PAID TEST · PLANNED
            </span>
            <h2 id="payment-title" className="mt-4 text-2xl font-extrabold">
              Unlock {selectedPaid.title}
            </h2>
            <p className="mt-3 text-slate-600">
              Pricing will appear here when secure test checkout is ready. No
              payment is being collected yet.
            </p>
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              Existing PDF purchases do not unlock tests. Test purchases will be
              verified separately.
            </div>
            <button
              type="button"
              onClick={() => setSelectedPaid(null)}
              className="mt-6 w-full rounded-xl bg-slate-950 px-5 py-3 font-bold text-white">
              Back to tests
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
