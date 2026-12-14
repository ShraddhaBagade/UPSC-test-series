import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../lib/AuthContext";
import { getAuthReturnTo } from "../lib/authReturnTo";
import { supabase } from "../lib/supabase";
import { authCodeErrorMessage } from "../lib/authCodeError";

function normaliseMobile(value) {
  const digits = value.replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }

  return digits;
}

export default function Register() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const returnTo = getAuthReturnTo(params.get("returnTo"));
  const fromTest =
    returnTo.startsWith("/test/") || returnTo.startsWith("/tests/payment/");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(
    () => params.get("email")?.trim().toLowerCase() || "",
  );
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (loading) {
    return (
      <p role="status" className="p-8 text-slate-700">
        Checking your account…
      </p>
    );
  }

  if (user) {
    return <Navigate to={returnTo} replace />;
  }

  async function createAccount(event) {
    event.preventDefault();
    setError("");

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = normaliseMobile(mobile);

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!/^\d{10}$/.test(cleanMobile)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setBusy(true);

    try {
      const { error: sendError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: {
            full_name: cleanName,
            mobile: cleanMobile,
          },
        },
      });

      if (sendError) {
        setError(authCodeErrorMessage(sendError));
        return;
      }

      setEmail(cleanEmail);
      setMobile(cleanMobile);
      setCode("");
      setCodeSent(true);
    } catch {
      setError("Could not create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }

    setBusy(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type: "email",
      });

      if (verifyError) {
        setError("That code is invalid or has expired. Please try again.");
        return;
      }

      navigate(returnTo, { replace: true });
    } catch {
      setError("Could not verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const loginHref =
    `/login?returnTo=${encodeURIComponent(returnTo)}` +
    (email.trim()
      ? `&email=${encodeURIComponent(email.trim().toLowerCase())}`
      : "");

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8fc] text-slate-950 dark:bg-slate-950 dark:text-white">
      <Header />

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none lg:grid-cols-[0.85fr_1fr]">
          <aside className="bg-gradient-to-br from-[#102b50] via-[#17436d] to-[#266e9d] px-7 py-9 text-white sm:px-10 sm:py-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-widest">
              <ShieldCheck size={16} />
              ExamByte account
            </div>

            <h1 className="mt-8 max-w-sm text-3xl font-extrabold leading-tight sm:text-4xl">
              {fromTest
                ? "Your practice starts here."
                : "Everything in one place."}
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-7 text-blue-100 sm:text-base">
              {fromTest
                ? "Create an account to take mock tests and keep your attempts connected to you."
                : "Use one verified account for your ExamByte study materials and mock tests."}
            </p>

            <div className="mt-10 space-y-4 border-t border-white/20 pt-7 text-sm text-blue-50">
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-300" />
                <span>One secure sign-in using your email</span>
              </div>
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-300" />
                <span>Your test attempts stay linked to your account</span>
              </div>
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-300" />
                <span>Return to the test or tier you selected</span>
              </div>
            </div>
          </aside>

          <section className="px-6 py-8 sm:px-10 sm:py-12">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700 dark:text-blue-300">
              {codeSent
                ? "Step 2 of 2 · Email verification"
                : "Step 1 of 2 · Your details"}
            </p>

            <h2 className="mt-3 text-3xl font-extrabold tracking-tight">
              {codeSent ? "Check your email" : "Create your account"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {codeSent
                ? `Enter the 6-digit verification code sent to ${email}.`
                : "Register to take mock tests, save attempts, and manage your ExamByte purchases."}
            </p>

            {!codeSent ? (
              <form onSubmit={createAccount} className="mt-8 space-y-5">
                <label className="block text-sm font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <UserRound size={17} />
                    Full name
                  </span>
                  <input
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Enter your full name"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                  />
                </label>

                <label className="block text-sm font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <Mail size={17} />
                    Email address
                  </span>
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                  />
                </label>

                <label className="block text-sm font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <Phone size={17} />
                    Mobile number
                  </span>
                  <input
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={mobile}
                    onChange={(event) => setMobile(event.target.value)}
                    placeholder="10-digit Indian mobile number"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                  />
                </label>

                {returnTo === "/checkout" && (
                  <p className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-950 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-100">
                    Bought PDFs as a guest? Use the same email address you used
                    at checkout to access your verified purchases.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60">
                  {busy ? "Sending your code…" : "Continue with email"}
                  {!busy && <ArrowRight size={18} />}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="mt-8 space-y-5">
                <label className="block text-sm font-semibold">
                  Verification code
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, ""))
                    }
                    placeholder="6-digit code"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-center text-xl font-bold tracking-[0.3em] text-slate-950 outline-none transition placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="w-full rounded-xl bg-amber-400 px-5 py-3.5 font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60">
                  {busy ? "Verifying…" : "Verify and continue"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setCodeSent(false);
                    setCode("");
                    setError("");
                  }}
                  className="w-full text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">
                  Change my details
                </button>
              </form>
            )}

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {error}
              </p>
            )}

            <div className="mt-8 border-t border-slate-200 pt-6 text-center text-sm dark:border-slate-700">
              <span className="text-slate-600 dark:text-slate-300">
                Already have an account?{" "}
              </span>
              <Link
                to={loginHref}
                className="font-bold text-blue-700 hover:underline dark:text-blue-300">
                Log in
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
