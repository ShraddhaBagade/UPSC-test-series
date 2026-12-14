import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ChevronDown,
  CircleAlert,
  Mail,
  Pencil,
  Phone,
  ReceiptText,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { authFetch } from "../lib/authFetch";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
const emailChangeEnabled = import.meta.env.VITE_EXAMBYTE_EMAIL_CHANGE_ENABLED === "true";

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatAmount(amountPaise, currency = "INR") {
  const amount = Number(amountPaise);

  if (!Number.isFinite(amount)) return "Amount unavailable";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount / 100);
}

async function getJson(url, signal) {
  const response = await authFetch(url, {
    cache: "no-store",
    signal,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Could not load your account.");
  }

  return result;
}

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

export default function Account() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [testSeriesPurchases, setTestSeriesPurchases] = useState([]);
  const [form, setForm] = useState({ fullName: "", mobile: "" });
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [changingEmail, setChangingEmail] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [resendingOrderId, setResendingOrderId] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");

  useEffect(() => {
    if (authLoading || !user) return;

    const controller = new AbortController();

    async function loadAccount() {
      setLoading(true);
      setError("");

      try {
        const [profileResult, purchasesResult] = await Promise.all([
          getJson("/api/my-profile", controller.signal),
          getJson("/api/my-purchases", controller.signal),
        ]);

        const nextProfile = profileResult.profile || {
          fullName: "",
          email: user.email || "",
          mobile: "",
        };

        setProfile(nextProfile);
        setForm({
          fullName: nextProfile.fullName || "",
          mobile: nextProfile.mobile || "",
        });
        setPurchases(
          Array.isArray(purchasesResult.purchases)
            ? purchasesResult.purchases
            : [],
        );
        setTestSeriesPurchases(
          Array.isArray(purchasesResult.testSeriesPurchases)
            ? purchasesResult.testSeriesPurchases
            : [],
        );
      } catch (caught) {
        if (caught.name !== "AbortError") {
          setError("We couldn't load your account right now. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAccount();

    return () => controller.abort();
  }, [authLoading, user?.id, user?.email]);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await authFetch("/api/my-profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not save your profile.");
      }

      setProfile(result.profile);
      setForm({
        fullName: result.profile.fullName || "",
        mobile: result.profile.mobile || "",
      });
      setSuccess("Your profile has been updated.");
      setEditingProfile(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeEmail(event) {
    event.preventDefault();
    if (!emailChangeEnabled) return;
    setEmailError("");
    setPendingEmail("");
    const email = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      setEmailError("Enter a valid new email address.");
      return;
    }
    if (email === user.email?.toLowerCase()) {
      setEmailError("Enter an address different from your current email.");
      return;
    }
    setChangingEmail(true);
    try {
      const { error: changeError } = await supabase.auth.updateUser(
        { email },
        { emailRedirectTo: `${window.location.origin}/account` },
      );
      if (changeError) throw changeError;
      setPendingEmail(email);
      setEditingEmail(false);
      setNewEmail("");
    } catch (caught) {
      setEmailError(caught instanceof Error ? caught.message : "Could not request an email change.");
    } finally {
      setChangingEmail(false);
    }
  }

  async function resendReceipt(orderId) {
    setResendingOrderId(orderId);
    setReceiptMessage("");
    setError("");

    try {
      const response = await authFetch("/api/resend-receipt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not resend your receipt.");
      }

      setReceiptMessage(result.message || "Your receipt has been sent.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not resend your receipt.",
      );
    } finally {
      setResendingOrderId("");
    }
  }

  if (authLoading) {
    return <p className="p-8">Checking your account...</p>;
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FBFCFF] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Header />
        <main className="flex flex-1 items-center px-4 py-12">
          <section className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <UserRound className="mx-auto h-12 w-12 text-amber-500" />
            <h1 className="mt-5 text-2xl font-extrabold">
              Your ExamByte account
            </h1>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              Sign in using the email used at checkout to manage your profile,
              orders, and purchased study notes.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <Link
                to="/login?returnTo=%2Faccount"
                className="rounded-xl bg-slate-900 px-5 py-3 font-extrabold text-white dark:bg-amber-400 dark:text-slate-950">
                Log in
              </Link>
              <Link
                to="/register?returnTo=%2Faccount"
                className="rounded-xl border border-slate-200 px-5 py-3 font-extrabold text-slate-800 dark:border-slate-700 dark:text-white">
                Register
              </Link>
            </div>
          </section>
        </main>
        <Footer />
      </div>
    );
  }

  const orderHistory = [
    ...purchases.map((purchase) => ({ ...purchase, kind: "pdf" })),
    ...testSeriesPurchases.map((purchase) => ({ ...purchase, kind: "test" })),
  ].sort((a, b) => Date.parse(b.capturedAt || 0) - Date.parse(a.capturedAt || 0));
  const awaitingEmail = pendingEmail || user.new_email || "";

  return (
    <div className="flex min-h-screen flex-col bg-[#FBFCFF] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />

      <main className="flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-600">My Account</p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              Welcome, {profile?.fullName || "ExamByte learner"}
            </h1>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              View your purchases and receipts, and update your profile.
            </p>
          </div>

          {receiptMessage ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
              {receiptMessage}
            </div>
          ) : null}

          {error && profile ? (
            <div className="mt-6 flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <CircleAlert className="mt-0.5 shrink-0" size={19} />
              <p>{error}</p>
            </div>
          ) : null}

          {loading ? (
            <p className="py-14 text-center text-slate-500">
              Loading your account...
            </p>
          ) : error && !profile ? (
            <div role="alert" className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">
              <p className="font-semibold text-slate-900">Account details are unavailable</p>
              <p className="mt-2 text-sm">Please refresh this page to try again.</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">Try again</button>
            </div>
          ) : (
            <>
              <div className="mt-8 space-y-8">
                <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold">Your purchases</h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Select a purchase to view its receipt.
                      </p>
                    </div>

                    <ReceiptText className="text-amber-500" size={24} />
                  </div>

                  {orderHistory.length ? (
                    <div className="mt-6 space-y-4">
                      {orderHistory.map((purchase) => (
                        <details
                          key={`${purchase.kind}-${purchase.orderId}`}
                          className="group rounded-2xl border border-slate-200 bg-white transition hover:border-amber-300 open:border-amber-300 dark:border-slate-800 dark:bg-slate-900">
                          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 rounded-2xl p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 [&::-webkit-details-marker]:hidden">
                            <span className="min-w-0">
                              <span className="block font-extrabold text-slate-900 dark:text-white">
                                {purchase.title || "Study notes"}
                              </span>
                              <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                                {formatDate(purchase.capturedAt)} · Payment verified
                              </span>
                            </span>
                            <span className="flex items-center gap-3">
                              <span className="font-extrabold text-slate-900 dark:text-white">
                                {formatAmount(purchase.amountPaise, purchase.currency)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-700">
                                <span className="group-open:hidden">View receipt</span>
                                <span className="hidden group-open:inline">Hide receipt</span>
                                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
                              </span>
                            </span>
                          </summary>

                          <div className="border-t border-slate-100 p-5 dark:border-slate-800">
                            <h3 className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
                              <ReceiptText size={18} className="text-amber-600" /> Payment receipt
                            </h3>
                            <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
                              <div><dt className="text-slate-500">Item purchased</dt><dd className="mt-1 font-semibold">{purchase.title || "Study notes"}</dd></div>
                              <div><dt className="text-slate-500">Amount paid</dt><dd className="mt-1 font-semibold">{formatAmount(purchase.amountPaise, purchase.currency)}</dd></div>
                              <div><dt className="text-slate-500">Payment date</dt><dd className="mt-1 font-semibold">{formatDate(purchase.capturedAt)}</dd></div>
                              <div><dt className="text-slate-500">Payment status</dt><dd className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700"><ShieldCheck size={16} /> Verified</dd></div>
                              <div className="sm:col-span-2"><dt className="text-slate-500">Order reference</dt><dd className="mt-1 break-all font-semibold">{purchase.orderId}</dd></div>
                              <div className="sm:col-span-2"><dt className="text-slate-500">Included</dt><dd className="mt-1 font-semibold">{purchase.kind === "test"
                                ? purchase.includesTier2 ? "SSC CHSL Tier I and Tier II access under your earlier pass" : "SSC CHSL Tier I paid tests"
                                : purchase.subjects?.join(", ") || "Purchased study material"}</dd></div>
                            </dl>
                            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                              {purchase.kind === "pdf" ? (
                                <>
                                  <Link to="/my-purchases" className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">Open study notes</Link>
                                  <button type="button" onClick={() => resendReceipt(purchase.orderId)} disabled={resendingOrderId === purchase.orderId}
                                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                                    <Mail size={16} /> {resendingOrderId === purchase.orderId ? "Sending..." : "Email receipt again"}
                                  </button>
                                </>
                              ) : <Link to="/tests" className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">Open tests</Link>}
                            </div>
                          </div>
                        </details>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
                      <BookOpen className="mx-auto text-amber-500" size={28} />
                      <h3 className="mt-3 font-extrabold">
                        No verified purchases yet
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                        If you bought as a guest, sign in with the same email
                        used during checkout. Your purchases will appear here
                        automatically after verification.
                      </p>
                      <Link
                        to="/"
                        className="mt-5 inline-flex rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white dark:bg-amber-400 dark:text-slate-950">
                        Explore study material
                      </Link>
                    </div>
                  )}

                  <div className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5 text-sm dark:border-slate-800">
                    <Pencil size={17} className="text-amber-600" />
                    <Link
                      to="/contact"
                      className="font-bold text-blue-700 hover:underline dark:text-blue-300">
                      Need help with an order or account?
                    </Link>
                  </div>
                </section>

                <section className="max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl bg-amber-100 p-3 text-amber-700">
                      <UserRound size={22} />
                    </span>
                    <div>
                      <h2 className="text-xl font-extrabold">
                        Profile settings
                      </h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Update your name and contact details.
                      </p>
                    </div>
                  </div>

                  {!editingProfile && (
                    <button type="button" onClick={() => { setSuccess(""); setEditingProfile(true); }}
                      className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50">
                      <Pencil size={16} /> Edit name and mobile
                    </button>
                  )}

                  <form className="mt-7 space-y-5" onSubmit={saveProfile}>
                    <label className="block text-sm font-bold">
                      Full name
                      <input
                        value={form.fullName}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            fullName: event.target.value,
                          }))
                        }
                        maxLength={80}
                        readOnly={!editingProfile}
                        className={`${inputClass} ${editingProfile ? "" : "bg-slate-50"}`}
                        autoComplete="name"
                        required
                      />
                    </label>

                    <label className="block text-sm font-bold">
                      Email address
                      <span className="relative mt-2 block">
                        <Mail
                          size={18}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          value={profile?.email || user.email || ""}
                          className={`${inputClass} bg-slate-50 pl-11`}
                          readOnly
                        />
                      </span>
                      <span className="mt-2 block text-xs font-normal text-slate-500">
                        This is your sign-in email. Changing it requires verification.
                      </span>
                    </label>

                    {emailChangeEnabled ? (
                      <div className="text-sm">
                        {awaitingEmail && user.email?.toLowerCase() !== awaitingEmail && (
                          <p role="status" className="mb-3 rounded-xl bg-amber-50 p-3 text-amber-900">
                            Confirm the messages sent to your current address and {awaitingEmail}. Your sign-in email stays the same until verification finishes.
                          </p>
                        )}
                        {editingEmail ? (
                          <div className="rounded-xl border border-slate-200 p-4">
                            <label className="font-bold" htmlFor="account-new-email">New sign-in email</label>
                            <input id="account-new-email" type="email" autoComplete="email" value={newEmail}
                              onChange={(event) => setNewEmail(event.target.value)}
                              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void changeEmail(event); } }}
                              className={inputClass} placeholder="you@example.com" />
                            <p className="mt-2 text-xs text-slate-600">Both your current and new email must be confirmed before the change takes effect.</p>
                            {emailError && <p role="alert" className="mt-2 text-rose-700">{emailError}</p>}
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={changingEmail} onClick={changeEmail}
                                className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50">
                                {changingEmail ? "Sending..." : "Send verification emails"}
                              </button>
                              <button type="button" onClick={() => { setEditingEmail(false); setEmailError(""); setNewEmail(""); }}
                                className="rounded-lg border border-slate-200 px-4 py-2 font-bold">Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <button type="button" onClick={() => { setEmailError(""); setEditingEmail(true); }}
                            className="font-bold text-blue-700 hover:underline">Change sign-in email</button>
                        )}
                      </div>
                    ) : (
                      <Link to="/contact" className="inline-block text-sm font-bold text-blue-700 hover:underline">
                        Need to change your sign-in email? Contact support
                      </Link>
                    )}

                    <label className="block text-sm font-bold">
                      Mobile number
                      <span className="relative mt-2 block">
                        <Phone
                          size={18}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          value={form.mobile}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              mobile: event.target.value,
                            }))
                          }
                          inputMode="numeric"
                          maxLength={15}
                          autoComplete="tel"
                          readOnly={!editingProfile}
                          className={`${inputClass} pl-11 ${editingProfile ? "" : "bg-slate-50"}`}
                          placeholder="10-digit mobile number"
                          required={editingProfile}
                        />
                      </span>
                    </label>

                    {success ? (
                      <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
                        {success}
                      </p>
                    ) : null}

                    {editingProfile && (
                      <div className="flex flex-wrap gap-3">
                        <button type="submit" disabled={saving}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-60">
                          <Save size={18} /> {saving ? "Saving..." : "Save changes"}
                        </button>
                        <button type="button" disabled={saving} onClick={() => {
                          setForm({ fullName: profile?.fullName || "", mobile: profile?.mobile || "" });
                          setError(""); setEditingProfile(false);
                        }} className="rounded-xl border border-slate-200 px-5 py-3 font-bold text-slate-700">
                          Cancel
                        </button>
                      </div>
                    )}
                  </form>
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
