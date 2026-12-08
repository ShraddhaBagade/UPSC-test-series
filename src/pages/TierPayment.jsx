import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";
import { LOCAL_CATALOG } from "./FreeTests";

const localPreview = import.meta.env.DEV;

function loadCashfree() {
  if (typeof window.Cashfree === "function") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load secure checkout. Please try again."));
    document.body.appendChild(script);
  });
}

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
  const [pricePaise, setPricePaise] = useState(null);
  const [checkoutEnabled, setCheckoutEnabled] = useState(false);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");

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
    setPricePaise(null);
    setCheckoutEnabled(false);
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

        if (!controller.signal.aborted) {
          setHasAccess(data.hasAccess);
          setPricePaise(Number.isInteger(data.pricePaise) ? data.pricePaise : null);
          setCheckoutEnabled(data.checkoutEnabled === true);
        }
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

  async function beginCheckout(event) {
    event.preventDefault();
    setPaymentError("");
    if (!checkoutEnabled || !Number.isInteger(pricePaise) || pricePaise <= 0 || !user?.email) {
      setPaymentError("This test-series pass is not ready for checkout yet.");
      return;
    }
    if (fullName.trim().length < 2 || !/^\d{10}$/.test(mobile.trim())) {
      setPaymentError("Enter your full name and a 10-digit mobile number.");
      return;
    }
    if (!acceptedTerms) {
      setPaymentError("Please accept the Terms and Refund Policy first.");
      return;
    }
    setPaying(true);
    try {
      const response = await authFetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "test_tier", tierId,
          customer: { fullName: fullName.trim(), mobile: mobile.trim(), email: user.email },
        }),
      });
      const order = await response.json();
      if (!response.ok || !order.paymentSessionId || !["sandbox", "production"].includes(order.cashfreeMode)) {
        throw new Error(order.error || "Could not start secure checkout.");
      }
      await loadCashfree();
      await window.Cashfree({ mode: order.cashfreeMode }).checkout({
        paymentSessionId: order.paymentSessionId,
        redirectTarget: "_self",
      });
      setPaying(false);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Could not start checkout.");
      setPaying(false);
    }
  }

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
      "No purchase is recorded yet. One pass unlocks the paid full-length and sectional tests in this tier as they become available.";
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
                      One purchase covers the paid full-length and subject-wise
                      tests in this tier as they become available.
                    </p>
                  </div>
                </div>

                {selectedTest && (
                  <p className="mt-7 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
                    You selected: <strong>{selectedTest}</strong>
                  </p>
                )}

                <div className="mt-7 border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="font-bold">What this pass includes</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    All paid full-length and subject-wise tests in this tier as
                    they become available. The free full-length mock stays free.
                    Only tests marked ready can be started now. PDF purchases
                    do not unlock tests. Each mock allows one attempt per account.
                    This pass has no scheduled access expiry.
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
                  <p className="mt-1 text-xl font-extrabold">
                    {pricePaise ? `₹${(pricePaise / 100).toLocaleString("en-IN")}` : "Not available yet"}
                  </p>
                </div>
                {!hasAccess && !localPreview && pricePaise && checkoutEnabled && !accessError && (
                  <form onSubmit={beginCheckout} className="mt-5 space-y-3">
                    <label className="block text-sm font-semibold" htmlFor="tier-buyer-name">
                      Full name
                    </label>
                    <input id="tier-buyer-name" autoComplete="name" value={fullName}
                      onChange={(event) => setFullName(event.target.value)} required minLength={2}
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-slate-950" />
                    <label className="block text-sm font-semibold" htmlFor="tier-buyer-mobile">
                      Mobile number
                    </label>
                    <input id="tier-buyer-mobile" autoComplete="tel" inputMode="numeric" value={mobile}
                      onChange={(event) => setMobile(event.target.value)} required pattern="[0-9]{10}"
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-slate-950" />
                    <label className="flex items-start gap-2 text-xs leading-5">
                      <input type="checkbox" checked={acceptedTerms}
                        onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1" />
                      <span>I agree to the <Link to="/terms" className="underline">Terms</Link> and
                        <Link to="/refund-policy" className="ml-1 underline">Refund Policy</Link>.</span>
                    </label>
                    {paymentError && <p role="alert" className="text-sm font-semibold text-rose-700">{paymentError}</p>}
                    <button type="submit" disabled={paying}
                      className="w-full rounded-xl bg-slate-950 px-5 py-3 font-bold text-white disabled:opacity-60">
                      {paying ? "Opening secure checkout..." : `Pay ₹${(pricePaise / 100).toLocaleString("en-IN")}`}
                    </button>
                  </form>
                )}
                {!hasAccess && !checkoutEnabled && !localPreview && (
                  <p className="mt-5 text-sm font-semibold text-amber-900">
                    Secure checkout is not open yet. No payment is being collected.
                  </p>
                )}
                {localPreview && <p className="mt-4 text-xs text-slate-600">Local preview only. No payment is collected here.</p>}
              </aside>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
