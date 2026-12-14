import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  ShieldCheck,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { getStudyMaterial } from "../lib/studyMaterials";

export default function StudyMaterialDetail() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const material = getStudyMaterial(subjectId);

  function startPurchase() {
    if (!material) return;

    const purchase = {
      id: `pdf-${material.id}`,
      type: "pdf",
      title: material.title,
      price: material.price,
      image: material.image || null,
      bundleCount: null,
      selectionSummary: material.title,
      subjectIds: [material.id],
      subjects: [material.title],
      items: [
        {
          id: material.id,
          title: material.title,
        },
      ],
    };

    sessionStorage.setItem(
      "examBytePendingPurchase",
      JSON.stringify(purchase),
    );

    navigate("/checkout");
  }

  if (!material) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FBFCFF] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Header />

        <main className="flex flex-1 items-center justify-center px-6 py-20 text-center">
          <div>
            <h1 className="text-3xl font-extrabold">
              Study material not found
            </h1>

            <p className="mt-3 text-slate-600 dark:text-slate-300">
              This PDF may have been moved or is not currently available.
            </p>

            <Link
              to="/#study-material"
              className="mt-6 inline-flex rounded-xl bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300">
              Browse study material
            </Link>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FBFCFF] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />

      <main className="flex-1 px-5 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-7xl">
          <Link
            to="/#study-material"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300">
            <ArrowLeft size={17} />
            Back to study material
          </Link>

          <div className="mt-7 grid gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
            <section>
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                {material.image ? (
                  <img
                    src={material.image}
                    alt={`${material.title} PDF cover`}
                    className="aspect-[4/3] w-full object-contain bg-slate-100 dark:bg-slate-900"
                  />
                ) : (
                  <div
                    className={`flex aspect-[4/3] items-center justify-center bg-gradient-to-br px-8 text-center ${
                      material.cover || "from-yellow-100 to-blue-100"
                    }`}>
                    <span className="text-3xl font-extrabold text-slate-800">
                      {material.title}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Preview sample pages
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      Review the sample before purchasing.
                    </p>
                  </div>

                  <a
                    href={material.sample}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
                    Open sample
                    <ExternalLink size={16} />
                  </a>
                </div>

                <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  <iframe
                    title={`${material.title} sample preview`}
                    src={material.sample}
                    className="h-[420px] w-full"
                  />
                </div>
              </div>
            </section>

            <section>
              <p className="text-sm font-bold uppercase tracking-widest text-amber-600 dark:text-amber-300">
                ExamByte study material
              </p>

              <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
                {material.title}
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">
                {material.text}. Designed for focused competitive-exam
                revision and clearer recall.
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-bold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                  Competitive-exam revision
                </span>
                <span className="rounded-full bg-blue-100 px-3 py-1.5 text-sm font-bold text-blue-800 dark:bg-blue-400/10 dark:text-blue-300">
                  {material.pages}
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300">
                  Digital PDF
                </span>
              </div>

              <div className="mt-8 rounded-3xl border border-amber-200 bg-[#FFF9EA] p-6 dark:border-amber-900/60 dark:bg-amber-400/10 sm:p-7">
                <div className="flex items-end justify-between gap-5">
                  <div>
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                      One-time purchase
                    </p>
                    <p className="mt-1 text-4xl font-extrabold text-slate-900 dark:text-white">
                      {material.price}
                    </p>
                  </div>

                  <FileText
                    size={34}
                    className="text-amber-600 dark:text-amber-300"
                  />
                </div>

                <button
                  type="button"
                  onClick={startPurchase}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-4 font-extrabold text-white transition hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300">
                  Buy {material.title}
                  <ArrowRight size={18} />
                </button>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <BookOpen className="text-amber-600 dark:text-amber-300" size={22} />
                  <p className="mt-3 text-sm font-bold">Focused revision</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                    Concise notes for structured revision.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <ShieldCheck className="text-emerald-600 dark:text-emerald-300" size={22} />
                  <p className="mt-3 text-sm font-bold">Secure access</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                    Available in your study library after payment.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <CheckCircle2 className="text-blue-600 dark:text-blue-300" size={22} />
                  <p className="mt-3 text-sm font-bold">Personal licence</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                    Your downloaded copy is personalised for you.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}