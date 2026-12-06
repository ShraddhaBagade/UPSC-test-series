import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";
import { LOCAL_CATALOG } from "./FreeTests";

const localPreview = import.meta.env.DEV;

export default function TierPayment() {
  const { tierId } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const [catalog, setCatalog] = useState(localPreview ? LOCAL_CATALOG : null);
  const [loading, setLoading] = useState(!localPreview);
  const [error, setError] = useState("");

  const [checkingAccess, setCheckingAccess] = useState(!localPreview);
  const [hasAccess, setHasAccess] = useState(null);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    if (localPreview) return undefined;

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
          throw new Error(data.error || "Could not load this exam tier.");
        }

        if (!controller.signal.aborted) setCatalog(data);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError.message || "Could not load this exam tier.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCatalog();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (localPreview) return undefined;

    if (!user?.id) {
      setCheckingAccess(false);
      setHasAccess(null);
      setAccessError("Please sign in to check your test-series access.");
      return undefined;
    }

    const controller = new AbortController();
    setCheckingAccess(true);
    setHasAccess(null);
    setAccessError("");

    async function checkAccess() {
      try {
        const response = await authFetch(
          `/api/tier-access?tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();

        if (
          !response.ok ||
          data.tierId !== tierId ||
          typeof data.hasAccess !== "boolean"
        ) {
          throw new Error(data.error || "Could not verify tier access.");
        }

        if (!controller.signal.aborted) setHasAccess(data.hasAccess);
      } catch (checkError) {
        if (!controller.signal.aborted) {
          setAccessError(checkError.message || "Could not verify tier access.");
        }
      } finally {
        if (!controller.signal.aborted) setCheckingAccess(false);
      }
    }

    void checkAccess();
    return () => controller.abort();
  }, [tierId, user?.id]);

  const tier = catalog?.tiers.find((item) => item.id === tierId);
  const exam = catalog?.exams.find((item) => item.id === tier?.exam_id);
  const selectedTest = location.state?.testTitle;

  let accessMessage;
  if (localPreview) {
    accessMessage =
      "Local preview: purchase status cannot be checked here. No payment is being collected.";
  } else if (checkingAccess) {
    accessMessage = "Checking your tier access...";
  } else if (accessError) {
    accessMessage = accessError;
  } else if (hasAccess) {
    accessMessage =
      "A verified tier purchase is recorded. Published tests for this tier can be opened from the test catalog; unpublished tests remain unavailable.";
  } else {
    accessMessage =
      "No verified purchase is recorded for this tier. Checkout is not available yet.";
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fd] text-slate-900 dark:bg-slate-950 dark:text-white">
      <Header />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
        <Link
          to="/tests"
          className="inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:underline dark:text-blue-300">
          <ArrowLeft size={17} />
          Back to test series
        </Link>

        {loading ? (
          <p role="status" className="mt-10">
            Loading exam tier...
          </p>
        ) : error || !tier || !exam ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-700 dark:bg-slate-900">
            <h1 className="text-2xl font-extrabold">Tier not available</h1>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              {error || "This exam tier is not listed yet."}
            </p>
          </div>
        ) : (
          <>
            <p className="mt-10 text-sm font-extrabold uppercase tracking-[0.18em] text-amber-600">
              ExamByte test series
            </p>
            <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">
              {exam.name} · {tier.name}
            </h1>
            <p className="mt-4 max-w-2xl text-slate-600 dark:text-slate-300">
              Review access to this exam tier's paid mock tests. Free tests
              require an account, but not a purchase.
            </p>

            <div className="mt-9 grid gap-6 lg:grid-cols-[1fr_320px]">
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="rounded-2xl bg-blue-50 p-3 text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                    <LockKeyhole size={25} />
                  </span>
                  <div>
                    <h2 className="text-2xl font-extrabold">
                      {tier.name} mock-test access
                    </h2>
                    <p className="mt-2 text-slate-600 dark:text-slate-300">
                      One tier-level purchase is planned to cover its paid
                      full-length and subject-wise tests.
                    </p>
                  </div>
                </div>

                {selectedTest && (
                  <p className="mt-7 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
                    You selected: <strong>{selectedTest}</strong>
                  </p>
                )}

                <div className="mt-7 border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="font-bold">Before payment opens</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    We will show the final price and included tests here. Access
                    will be recorded only after our server verifies payment. PDF
                    purchases do not unlock mock tests.
                  </p>
                </div>
              </section>

              <aside className="h-fit rounded-3xl border border-amber-200 bg-amber-50 p-6 text-slate-950 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                  <ShieldCheck size={19} />
                  Signed-in account
                </div>
                <p className="mt-2 break-all text-sm text-slate-700">
                  {user?.email || "Checking account..."}
                </p>

                <div
                  role="status"
                  className="mt-6 rounded-xl border border-amber-200 bg-white/75 p-4 text-sm leading-6 text-slate-700">
                  <strong className="block text-slate-950">Tier access</strong>
                  {accessMessage}
                </div>
                {hasAccess && (
                  <Link to="/tests" className="mt-4 inline-flex font-bold text-blue-700 hover:underline">
                    Return to your tests
                  </Link>
                )}

                <div className="mt-6 border-t border-amber-200 pt-6">
                  <p className="text-sm font-semibold text-slate-600">
                    Package price
                  </p>
                  <p className="mt-1 text-xl font-extrabold">Not set yet</p>
                </div>

                <button
                  type="button"
                  disabled
                  className="mt-6 w-full cursor-not-allowed rounded-xl bg-slate-300 px-5 py-3 font-bold text-slate-600">
                  Checkout not available yet
                </button>
                <p className="mt-3 text-xs leading-5 text-slate-600">
                  No payment is being collected on this page.
                </p>
              </aside>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
