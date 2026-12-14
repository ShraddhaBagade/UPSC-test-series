import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ShieldCheck, X } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PassArtwork from "../components/PassArtwork";
import { useAuth } from "../lib/AuthContext";
import { authFetch } from "../lib/authFetch";
import { LOCAL_CATALOG } from "../data/localCatalog";
import { summarizeChslPassOffer } from "../lib/chslPassOffer";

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

export default function TierPayment({ asDialog = false, tierIdOverride, onBack, onClose }) {
  const { tierId: routeTierId } = useParams();
  const tierId = tierIdOverride || routeTierId;
  const { user } = useAuth();

  const [catalog, setCatalog] = useState(localPreview ? LOCAL_CATALOG : null);
  const [loading, setLoading] = useState(!localPreview);
  const [error, setError] = useState("");

  const [checkingAccess, setCheckingAccess] = useState(!localPreview);
  const [hasAccess, setHasAccess] = useState(null);
  const [accessError, setAccessError] = useState("");
  const [pricePaise, setPricePaise] = useState(localPreview ? LOCAL_CATALOG.chslPass.pricePaise : null);
  const [checkoutEnabled, setCheckoutEnabled] = useState(false);
  const [offer, setOffer] = useState(null);
  const [offerError, setOfferError] = useState("");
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
    if (localPreview || tierId !== "ssc-chsl-tier-1") return undefined;
    const controller = new AbortController();
    setOffer(null);
    setOfferError("");
    async function loadOffer() {
      try {
        const response = await fetch(
          `/api/tier-tests?tierId=${encodeURIComponent(tierId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.tests)) {
          throw new Error("Could not check current test availability.");
        }
        if (!controller.signal.aborted) setOffer(summarizeChslPassOffer(data.tests));
      } catch {
        if (!controller.signal.aborted) {
          setOfferError("Could not check the tests available today. Please try again later.");
        }
      }
    }
    void loadOffer();
    return () => controller.abort();
  }, [tierId]);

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
  const supportedTier = tierId === "ssc-chsl-tier-1" && tier?.exam_id === "ssc-chsl";
  const displayPricePaise = Number.isInteger(pricePaise)
    ? pricePaise : supportedTier ? catalog?.chslPass?.pricePaise : null;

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
      "Your SSC CHSL Tier I pass is active. Published paid Tier I tests can be opened from the test catalog.";
  } else {
    accessMessage =
      "No SSC CHSL Tier I pass is recorded yet. One purchase covers published paid Tier I tests.";
  }

  const paymentForm = !hasAccess && !accessError && (localPreview || (pricePaise && checkoutEnabled && offer?.paidMocksAvailable > 0)) && (
    <form onSubmit={beginCheckout} className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#363241]" htmlFor="tier-buyer-name">Full name</label>
          <input id="tier-buyer-name" autoComplete="name" value={fullName}
            onChange={(event) => setFullName(event.target.value)} required minLength={2}
            placeholder="As on your account"
            className="w-full rounded-xl border border-[#dfdce5] bg-white px-3.5 py-3 text-[#282635] outline-none transition placeholder:text-[#9995a4] focus:border-[#9c88ba] focus:ring-2 focus:ring-[#eee7f6]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#363241]" htmlFor="tier-buyer-mobile">Mobile number</label>
          <input id="tier-buyer-mobile" type="tel" autoComplete="tel" inputMode="numeric" value={mobile}
            onChange={(event) => setMobile(event.target.value)} required pattern="[0-9]{10}"
            placeholder="10-digit number"
            className="w-full rounded-xl border border-[#dfdce5] bg-white px-3.5 py-3 text-[#282635] outline-none transition placeholder:text-[#9995a4] focus:border-[#9c88ba] focus:ring-2 focus:ring-[#eee7f6]" />
        </div>
      </div>
      <label className="mt-5 flex items-start gap-3 rounded-xl border border-[#ece9ef] bg-[#faf9fc] p-3 text-xs leading-5 text-[#565263]">
        <input type="checkbox" checked={acceptedTerms}
          onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#665486]" />
        <span>I agree to the <Link to="/terms" className="font-bold text-[#5b4e80] underline underline-offset-2">Terms</Link> and
          <Link to="/refund-policy" className="ml-1 font-bold text-[#5b4e80] underline underline-offset-2">Refund Policy</Link>.</span>
      </label>
      {paymentError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">{paymentError}</p>}
      <button type="submit" disabled={paying || localPreview}
        className="mt-6 flex min-h-14 w-full items-center justify-center rounded-xl border border-[#e1ae29] bg-[#ffd34f] px-5 py-3 font-extrabold text-[#302a37] shadow-[0_8px_20px_rgba(187,136,35,0.20)] transition hover:-translate-y-0.5 hover:bg-[#ffdf78] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b6aa3] disabled:cursor-not-allowed disabled:border-[#dcd9e1] disabled:bg-[#e9e6ed] disabled:text-[#777180] disabled:shadow-none">
        {localPreview ? "Local preview — payment disabled" : paying ? "Opening secure checkout..." : `Pay ₹${(pricePaise / 100).toLocaleString("en-IN")}`}
      </button>
    </form>
  );

  const checkoutContent = (
    <div role={asDialog ? "dialog" : undefined} aria-modal={asDialog ? "true" : undefined}
      aria-labelledby="tier-checkout-title"
      className={"relative w-full max-w-[820px] overflow-y-auto rounded-[26px] border border-[#e9dfc9] border-t-4 border-t-[#f4c84a] bg-[#fffefb] text-[#302a37] shadow-[0_34px_90px_-18px_rgba(30,26,38,0.34)] " + (asDialog ? "max-h-[92dvh]" : "")}>
      {asDialog && <button data-dialog-focus type="button" onClick={onClose} aria-label="Close payment details"
        className="absolute right-5 top-5 z-10 rounded-full border border-[#e7e0d6] bg-white p-2 text-[#665e69] shadow-sm transition hover:bg-[#fff8e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
        <X size={18} />
      </button>}
      <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="flex flex-col bg-gradient-to-br from-[#ffe08a] via-[#f7e6cb] to-[#e9e3f1] px-6 py-6 md:min-h-[560px] md:p-8">
          <div className="flex items-center gap-3">
            <img src="/exambyte-logo.webp" alt="" className="h-11 w-11 rounded-full border border-[#e9be56] bg-[#ffcd38] object-cover" />
            <span className="text-lg font-extrabold tracking-tight">ExamByte</span>
          </div>
          <div className="mt-7 md:mt-14">
            <h3 className="text-xl font-extrabold leading-tight tracking-tight">SSC CHSL Tier I Test Series</h3>
            <div className="mt-5 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-[0_10px_24px_rgba(113,82,47,0.08)]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#725f4b]">Total</p>
              <p className="mt-1 text-3xl font-extrabold">
                {Number.isInteger(displayPricePaise) ? "₹" + (displayPricePaise / 100).toLocaleString("en-IN") : "—"}
              </p>
            </div>
          </div>
          <p className="mt-6 text-xs leading-5 text-[#655966] md:mt-auto">
            Unlock published paid full-length and subject tests for Tier I. Mock 1 is free; Tier II is separate.
          </p>
          <div className="hidden md:block"><PassArtwork /></div>
        </aside>
        <section className="px-6 pb-8 pt-8 sm:px-10 md:py-10">
          {asDialog ? (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#665775] hover:underline">
              <ArrowLeft size={15} /> Back to tests
            </button>
          ) : (
            <Link to="/tests" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#665775] hover:underline">
              <ArrowLeft size={15} /> Back to tests
            </Link>
          )}
          <h2 id="tier-checkout-title" className="mt-6 text-[29px] font-extrabold leading-tight tracking-tight sm:text-[36px]">Payment details</h2>
          <div aria-hidden="true" className="mt-4 h-1.5 w-14 rounded-full bg-[#f2c64c]" />
          {loading ? (
            <p role="status" className="mt-6 text-sm text-[#656172]">Loading your pass...</p>
          ) : error || !tier || !exam || !supportedTier ? (
            <p role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error || "This SSC CHSL tier is not listed yet."}</p>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs text-[#686376]">
                <ShieldCheck size={15} className="text-[#677c69]" /> Signed in as <span className="break-all font-bold text-[#363241]">{user?.email || "Not signed in"}</span>
              </div>
              {(checkingAccess || accessError || hasAccess) && (
                <p role="status" className="mt-4 rounded-xl border border-[#e8e5ef] bg-[#faf9fd] p-3 text-xs leading-5 text-[#615b70]">{accessMessage}</p>
              )}
              {!user && <Link to={"/login?returnTo=" + encodeURIComponent("/tests/payment/" + tierId)}
                className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-[#43344f] px-5 py-3 font-bold text-white">Sign in to continue</Link>}
              {hasAccess && <Link to="/tests" className="mt-5 inline-flex font-bold text-[#5b4e80] hover:underline">Return to your tests</Link>}
              {offer && (
                <div className="mt-5 rounded-xl border border-[#e9dfc9] bg-[#fffaf0] p-4 text-sm leading-6 text-[#4d4350]">
                  <p className="font-bold text-[#302a37]">What is available today</p>
                  <p>{offer.paidMocksAvailable} paid full-length mocks and {offer.paidSubjectTestsAvailable} paid subject tests. Mock 1 is free for everyone.</p>
                  {offer.comingSoonMockNumbers.length > 0 && (
                    <p className="mt-2">Mocks {offer.comingSoonMockNumbers.join(", ")} are coming soon. This pass also unlocks them when published.</p>
                  )}
                </div>
              )}
              {!offer && !offerError && !localPreview && !loading && (
                <p role="status" className="mt-5 text-sm text-[#656172]">Checking current test availability...</p>
              )}
              {offerError && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{offerError}</p>}
              {offer && offer.paidMocksAvailable === 0 && !hasAccess && (
                <p role="status" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The paid full-length mocks are not available yet. Checkout is paused.</p>
              )}
              {paymentForm}
              {!hasAccess && !checkoutEnabled && !localPreview && !checkingAccess && !accessError && user && (
                <p className="mt-5 rounded-xl border border-[#f1dfb7] bg-[#fff9eb] p-3 text-sm font-medium text-[#745b30]">Checkout is not open for this account yet. No payment is being collected.</p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
  if (asDialog) return checkoutContent;

  return (
    <div className="flex min-h-screen flex-col bg-[#fbfaf8] text-[#282635] dark:bg-slate-950">
      <Header forceLight />
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-start justify-center px-4 py-10 sm:py-14">
        {checkoutContent}
      </main>
      <Footer />
    </div>
  );
}
