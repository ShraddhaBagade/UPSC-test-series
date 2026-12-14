import {
  BrowserRouter as Router,
  Link,
  Navigate,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { Clock, Instagram, Mail, MessageCircle } from "lucide-react";
import TierPayment from "./pages/TierPayment";
import LandingPage from "./pages/LandingPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Checkout from "./pages/Checkout";
import MyPurchases from "./pages/MyPurchases";
import PaymentResult from "./pages/PaymentResult";
import LegalPage from "./pages/LegalPage";
import { AuthProvider, useAuth } from "./lib/AuthContext";
import Account from "./pages/Account";
import About from "./pages/About";
import StudyMaterialDetail from "./pages/StudyMaterialDetail";
import FreeTests from "./pages/FreeTests";
import FreeTestAttempt from "./pages/FreeTestAttempt";
import TestReport from "./pages/TestReport";

function RequireExamLogin({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Only the owner's local Vite layout preview skips login.
  if (import.meta.env.DEV && location.pathname === "/test/preview") {
    return children;
  }

  if (loading) {
    return (
      <p className="p-8" role="status">
        Checking your login…
      </p>
    );
  }

  if (!user) {
    const returnTo = encodeURIComponent(location.pathname);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  return children;
}
function ComingSoon({ title }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#FBFCFF] px-6 text-center text-slate-900">
      <h1 className="text-3xl font-extrabold">{title}</h1>

      <p className="mt-3 text-slate-600">This page is coming soon.</p>

      <Link
        to="/"
        className="mt-6 rounded-xl bg-yellow-500 px-5 py-3 font-semibold text-white">
        Back to ExamByte
      </Link>
    </main>
  );
}

function ContactPage() {
  return (
    <LegalPage title="Contact ExamByte">
      <p className="max-w-2xl text-lg leading-8">
        Need help with an order, PDF delivery, bundle selection, or access to
        your study material? Our support team is here to help.
      </p>

      <div className="grid gap-4 pt-2 md:grid-cols-2">
        <a
          href="https://www.instagram.com/exambyteindia/"
          target="_blank"
          rel="noreferrer"
          className="group rounded-2xl border border-pink-100 bg-pink-50 p-5 transition hover:-translate-y-1 hover:border-pink-200 hover:shadow-md">
          <div className="flex items-start gap-4">
            <span className="rounded-xl bg-pink-200 p-3 text-pink-700">
              <Instagram size={22} />
            </span>

            <div>
              <h2 className="font-bold text-slate-900">Instagram DM</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Message us for quick questions about PDFs, bundles, and
                previews.
              </p>
              <span className="mt-3 inline-block text-sm font-bold text-pink-700 group-hover:underline">
                @exambyteindia →
              </span>
            </div>
          </div>
        </a>

        <a
          href="mailto:exambyte01@gmail.com"
          className="group rounded-2xl border border-blue-100 bg-blue-50 p-5 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-md">
          <div className="flex items-start gap-4">
            <span className="rounded-xl bg-blue-200 p-3 text-blue-700">
              <Mail size={22} />
            </span>

            <div>
              <h2 className="font-bold text-slate-900">Email Support</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                For payment, order, delivery, or technical support questions.
              </p>
              <span className="mt-3 inline-block text-sm font-bold text-blue-700 group-hover:underline">
                exambyte01@gmail.com →
              </span>
            </div>
          </div>
        </a>
      </div>

      <div className="rounded-2xl border border-yellow-100 bg-[#FFF9EA] p-5">
        <div className="flex gap-3">
          <span className="rounded-xl bg-yellow-200 p-3 text-yellow-800">
            <Clock size={21} />
          </span>

          <div>
            <h2 className="font-bold text-slate-900">Support response time</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              We usually reply within 1–2 business days. Please include your
              order email and payment reference when asking about an existing
              order.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-100 pt-5 text-sm text-slate-500">
        <MessageCircle size={18} className="text-yellow-600" />
        For faster help, please contact us through Instagram DM.
      </div>
    </LegalPage>
  );
}

function TermsPage() {
  return (
    <LegalPage title="Terms & Conditions">
      <p className="max-w-3xl text-lg leading-8">
        Welcome to ExamByte. These Terms & Conditions govern your use of the
        ExamByte website and purchase of our digital educational products.
        Please read them before placing an order.
      </p>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          1. About ExamByte
        </h2>

        <p className="mt-3">
          ExamByte provides digital revision PDFs and online practice tests for
          personal study. These resources support revision, self-testing, and
          exam preparation.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          2. Acceptance of these terms
        </h2>

        <p className="mt-3">
          By browsing this website, creating an account, or purchasing an
          ExamByte product, you agree to these Terms & Conditions, our Refunds &
          Cancellations Policy, and any information shown during checkout.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          3. Products and prices
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            ExamByte offers digital PDFs and online test-series access. No
            physical product is shipped.
          </li>
          <li>
            Product descriptions, included subjects or tests, current
            availability, and prices are displayed before payment. A planned
            test title is not available to attempt until it is marked ready.
          </li>
          <li>All prices are shown in Indian Rupees (₹ / INR).</li>
          <li>
            We may update prices or offers for future orders. The price and
            access terms accepted for an already completed order will not be
            changed merely because a later price or offer changes.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          4. Payments and order confirmation
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            Payment must be successfully completed and verified before a digital
            product is delivered or made available.
          </li>
          <li>
            An order is confirmed only after successful payment confirmation.
          </li>
          <li>
            If payment is pending, failed, reversed, or not verified, the order
            will not be fulfilled until the payment status is confirmed.
          </li>
          <li>
            Please check the product, included access, price, account email,
            and any bundle selections before completing payment.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          5. Digital delivery and access
        </h2>

        <p className="mt-3">
          After successful payment, a purchased PDF may be delivered by email
          or made available in the buyer’s library. A test-series pass is tied
          to the signed-in account used at checkout; it does not unlock PDF
          purchases. Tests can be opened once they are published for that tier.
          If a verified payment does not grant the stated access, contact us
          with the order reference so we can investigate.
        </p>

        <p className="mt-3">
          The SSC CHSL Tier I catalog plans ten full-length mocks: Mock 1 is
          free, and Mocks 2–10 are included with the paid pass as they are
          published. The pass also covers published paid subject tests. Earlier
          purchases that explicitly included Tier II retain that coverage.
          Free tests do not require a purchase.
          The pass has no scheduled access expiry. Each mock allows one attempt
          per account; after the test ends, the account can view its result and
          answer report. Planned test titles are not immediately playable, and
          no release date is promised unless one is expressly shown. This pass
          does not include other exams or tiers.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          6. Personal-use licence
        </h2>

        <p className="mt-3">
          A purchase grants the named account a personal, non-transferable
          right to use the purchased PDFs or test-series access for study.
        </p>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            Do not share PDFs, test questions, answer reports, or account access
            with friends, groups, or coaching classes.
          </li>
          <li>
            Do not upload these materials to Telegram, Google Drive, websites,
            or social media.
          </li>
          <li>
            Do not copy, reproduce, modify, resell, rent, or redistribute them.
          </li>
          <li>
            Do not remove watermarks, copyright notices, or ExamByte branding.
          </li>
          <li>Do not use the content for commercial teaching or resale.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          7. Intellectual property
        </h2>

        <p className="mt-3">
          ExamByte PDFs, test questions, explanations, branding, graphics,
          text, layouts, and website materials are owned by ExamByte or used
          with permission. A purchase does not transfer ownership or copyright
          to the buyer.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          8. No guarantee of examination results
        </h2>

        <p className="mt-3">
          ExamByte PDFs and tests are study resources. We do not guarantee any
          exam score, rank, selection, result, job offer, or outcome. Individual
          results depend on many factors, including the learner’s preparation,
          practice, and exam performance.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          9. Refunds and cancellations
        </h2>

        <p className="mt-3">
          Refund and cancellation requests are handled according to our Refunds
          & Cancellations Policy and applicable law. Please read the sections
          for PDFs and online test-series access before paying.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          10. Acceptable use
        </h2>

        <p className="mt-3">
          You must not misuse the ExamByte website, interfere with its security,
          attempt unauthorised access, submit false payment information, or use
          the website for unlawful purposes.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          11. Changes to these terms
        </h2>

        <p className="mt-3">
          ExamByte may update these Terms & Conditions when needed. The version
          available on the website at the time of your purchase will apply to
          that order.
        </p>
      </section>

      <section className="rounded-2xl border border-yellow-100 bg-[#FFF9EA] p-5">
        <h2 className="text-lg font-extrabold text-slate-900">
          12. Contact us
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          For questions about these Terms & Conditions, contact ExamByte at{" "}
          <a
            href="mailto:exambyte01@gmail.com"
            className="font-semibold text-yellow-700 underline">
            exambyte01@gmail.com
          </a>{" "}
          or through{" "}
          <a
            href="https://www.instagram.com/exambyteindia/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-yellow-700 underline">
            @exambyteindia
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}

function RefundPolicyPage() {
  return (
    <LegalPage title="Refunds & Cancellations">
      <p className="max-w-3xl text-lg leading-8">
        ExamByte provides digital revision PDFs and online practice-test access.
        Please read this policy before placing an order.
      </p>

      <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
        <h2 className="text-lg font-extrabold text-slate-900">
          PDFs and test-series passes
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          No physical products are shipped. A PDF purchase is delivered to the
          buyer’s library or by the stated method. A test-series pass grants
          the purchasing account access to published paid SSC CHSL Tier I
          tests as they become available. Earlier purchases that explicitly
          included Tier II retain that coverage. Tests marked planned are not playable until published.
          Please review which tests are ready before paying.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">Cancellations</h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            Orders can be cancelled before payment is successfully completed.
          </li>
          <li>
            If payment is successful but delivery has not started, contact
            ExamByte immediately. We will review whether cancellation is
            possible.
          </li>
          <li>
            Once a PDF has been delivered or a test-series pass has been
            activated, contact us to request a review rather than assuming
            access can be cancelled automatically.
          </li>
          <li>
            For 3-PDF and 5-PDF bundles, please check your chosen subjects
            carefully before completing payment.
          </li>
          <li>
            For the SSC CHSL pass, check Tier I coverage, ready
            tests, planned tests, the one-attempt rule, and access terms before
            payment.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          Situations where a refund may be approved
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>You were charged more than once for the same order.</li>
          <li>
            You were charged an incorrect amount because of an ExamByte pricing
            or technical error.
          </li>
          <li>
            Payment was successful but the purchased PDF was not delivered
            within the stated delivery time.
          </li>
          <li>
            The wrong PDF or wrong bundle was delivered because of an ExamByte
            error.
          </li>
          <li>
            A delivered PDF is corrupted, cannot be opened, or has a genuine
            technical issue that cannot be fixed or replaced.
          </li>
          <li>A bundle did not include the selected number of PDF subjects.</li>
          <li>
            A verified test-series payment did not grant the purchasing account
            access, and we cannot resolve the access problem promptly.
          </li>
          <li>
            A paid test was materially different from its description, or a
            significant technical fault prevented use and could not be fixed.
          </li>
          <li>
            We cannot provide a paid test or other access we expressly promised
            at purchase. We will review an appropriate remedy or refund.
          </li>
          <li>
            A duplicate order was created because of a technical or payment
            gateway issue.
          </li>
          <li>
            A verified unauthorised-payment issue is reported and confirmed
            after review with the payment provider or bank.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          Situations where a refund is normally not available
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>Change of mind after the PDF has been delivered or accessed.</li>
          <li>Not using the PDF after purchase.</li>
          <li>
            Choosing not to start an available paid mock after the pass was
            correctly activated, by itself.
          </li>
          <li>
            Expecting a particular exam score, rank, selection, or result.
          </li>
          <li>
            Buying the wrong subject or bundle after it has already been
            delivered.
          </li>
          <li>
            Not checking the product description, sample pages, subjects, or
            price before completing payment.
          </li>
          <li>
            Device, storage, internet, browser, or PDF-reader issues where the
            PDF itself is working correctly.
          </li>
          <li>
            Providing an incorrect email address or account information during
            checkout after delivery has already been made to the submitted
            details.
          </li>
          <li>
            Sharing, copying, uploading, reselling, or redistributing ExamByte
            material.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-yellow-100 bg-[#FFF9EA] p-5">
        <h2 className="text-lg font-extrabold text-slate-900">
          How to request support or a refund
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          For prompt help, contact ExamByte as soon as possible, preferably
          within 7 days of noticing a problem, through Instagram or email.
          Later requests and any rights under applicable law are not excluded.
          Please include your full name, order email, order ID if available,
          payment reference / UTR, payment date, amount, and a short description
          of the issue. Do not send sensitive payment credentials.
        </p>

        <p className="mt-3 text-sm font-semibold leading-6 text-slate-700">
          Never share your UPI PIN, OTP, card number, CVV, or bank password.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          Refund processing
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            We aim to respond to support requests within 1–2 business days.
          </li>
          <li>
            Approved refunds will be sent to the original payment method where
            possible.
          </li>
          <li>
            After a refund is initiated, final credit timing depends on the
            payment method and the customer’s bank.
          </li>
          <li>
            This policy does not remove any rights available under applicable
            law.
          </li>
        </ul>
      </section>
    </LegalPage>
  );
}

function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p className="max-w-3xl text-lg leading-8">
        ExamByte respects your privacy. This Privacy Policy explains what
        information we collect, why we collect it, and how we use and protect
        it.
      </p>

      <p className="text-sm text-slate-500">Last updated: 8 December 2026</p>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          1. Information we may collect
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>
            Name, email address, and mobile number used to create an account or
            place an order.
          </li>
          <li>
            Order details, including purchased PDFs, selected bundle subjects,
            and test-series passes.
          </li>
          <li>
            Practice-test attempts, marked answers, timing, scores, and answer
            reports associated with your account.
          </li>
          <li>
            Payment status, payment reference, transaction ID, or UTR where
            needed for support.
          </li>
          <li>
            Messages or information you send through email, Instagram, or
            support requests.
          </li>
          <li>
            Basic technical information needed to operate and protect the
            website.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          2. Payment information
        </h2>

        <p className="mt-3">
          Payments are processed through our payment gateway provider. ExamByte
          does not store your card number, CVV, UPI PIN, OTP, internet-banking
          password, or other sensitive payment credentials.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          3. How we use your information
        </h2>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-600">
          <li>To process payments and confirm orders.</li>
          <li>To provide access to purchased PDFs and paid practice tests.</li>
          <li>To save test progress and show scores, explanations, and reports.</li>

          <li>
            To create a personalised watermark on purchased PDFs containing your
            name, email address, mobile number, and order ID to help prevent
            unauthorised sharing, copying, or resale.
          </li>
          <li>
            To identify a personal test answer report using the student’s name
            and email address.
          </li>

          <li>
            To respond to delivery, payment, technical, or support requests.
          </li>
          <li>
            To prevent fraud, duplicate orders, misuse, or unauthorised access.
          </li>
          <li>
            To maintain records required for accounting, legal, or business
            purposes.
          </li>
          <li>To improve the ExamByte website and customer experience.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          4. When information may be shared
        </h2>

        <p className="mt-3">
          ExamByte does not sell your personal information. We may share limited
          information only when necessary with trusted providers that help us
          operate the website, process payments, deliver products, provide
          technical support, comply with law, or protect against fraud.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          5. Data security
        </h2>

        <p className="mt-3">
          We take reasonable steps to protect the information we hold. However,
          no internet transmission or electronic storage system can be
          guaranteed to be completely secure. Please do not send sensitive
          banking details, OTPs, passwords, card numbers, CVVs, or UPI PINs
          through email or Instagram.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          6. Data retention
        </h2>

        <p className="mt-3">
          We retain order and account information only for as long as reasonably
          necessary to provide purchased access, resolve support issues, prevent
          fraud, and meet legal or accounting obligations.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          7. Your choices
        </h2>

        <p className="mt-3">
          You may contact us to ask about the personal information associated
          with your ExamByte account or order. We may need to verify your
          identity before acting on a request.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-slate-900">
          8. Changes to this policy
        </h2>

        <p className="mt-3">
          We may update this Privacy Policy when required. The latest version
          will always be available on this website.
        </p>
      </section>

      <section className="rounded-2xl border border-yellow-100 bg-[#FFF9EA] p-5">
        <h2 className="text-lg font-extrabold text-slate-900">9. Contact us</h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          For privacy-related questions, email{" "}
          <a
            href="mailto:exambyte01@gmail.com"
            className="font-semibold text-yellow-700 underline">
            exambyte01@gmail.com
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/tests" element={<FreeTests />} />
          <Route
            path="/test/:id"
            element={
              <RequireExamLogin>
                <FreeTestAttempt />
              </RequireExamLogin>
            }
          />
          <Route
            path="/test/:id/report"
            element={
              <RequireExamLogin>
                <TestReport />
              </RequireExamLogin>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route
            path="/tests/payment/:tierId"
            element={
              <RequireExamLogin>
                <TierPayment />
              </RequireExamLogin>
            }
          />

          <Route path="/payment-result" element={<PaymentResult />} />
          <Route path="/my-purchases" element={<MyPurchases />} />
          <Route path="/account" element={<Account />} />
          <Route path="/contact" element={<ContactPage />} />

          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />

          <Route path="/terms" element={<TermsPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/notes/:subjectId" element={<StudyMaterialDetail />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}
