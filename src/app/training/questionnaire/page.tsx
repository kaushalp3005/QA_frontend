"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeft, ExternalLink, FileQuestion, Image as ImageIcon, Inbox, Link2, ListChecks } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import QuestionnaireQuestions from "@/components/training/QuestionnaireQuestions";
import QuestionnaireResponses from "@/components/training/QuestionnaireResponses";
import { QUESTIONNAIRES, questionCount } from "@/config/questionnaires";

// Training questionnaires (staff view): one box per Word file in docs/Quesnari.
// Tap a box to see its questions and its own fill link
// (/questionnaire-form?q=N, no login), which opens only that questionnaire.
// The open box is kept in the URL hash (#slug) so a link opens the same one.
//
// Second tab, Responses (?tab=responses, optionally &q=N): what people
// submitted through those links. It only renders after mount (the tab is read
// from the URL in an effect), so its browser-only reads are safe.

type Tab = "questions" | "responses";

const publicLink = (no: number) => `${window.location.origin}/questionnaire-form?q=${no}`;

const copyLink = async (no: number) => {
  const url = publicLink(no);
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    window.prompt("Copy this link:", url);
  }
};

export default function QuestionnairePage() {
  const router = useRouter();
  // Nothing is open until a box is tapped.
  const [active, setActive] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("questions");
  // Questionnaire the Responses tab opens filtered to.
  const [responsesQ, setResponsesQ] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "responses") {
      const q = Number(params.get("q"));
      setResponsesQ(QUESTIONNAIRES.some((x) => x.no === q) ? q : null);
      setTab("responses");
      return;
    }
    const fromHash = window.location.hash.slice(1);
    if (QUESTIONNAIRES.some((q) => q.slug === fromHash)) setActive(fromHash);
  }, []);

  const showTab = (next: Tab, q: number | null = null) => {
    setTab(next);
    setResponsesQ(q);
    const url =
      next === "responses"
        ? `${window.location.pathname}?tab=responses${q ? `&q=${q}` : ""}`
        : `${window.location.pathname}${active ? `#${active}` : ""}`;
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Tapping the open box again closes it.
  const toggle = (slug: string) => {
    const next = active === slug ? null : slug;
    setActive(next);
    window.history.replaceState(null, "", next ? `#${next}` : window.location.pathname);
    if (next) setTimeout(() => contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const current = QUESTIONNAIRES.find((q) => q.slug === active) ?? null;

  return (
    <DashboardLayout>
      <div>
        <button
          onClick={() => router.push("/training")}
          className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-ink-500 hover:text-ink-700 hover:bg-cream-200 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <PageHeader
          title="Questionnaire"
          subtitle={
            tab === "responses"
              ? "Answers submitted through the questionnaire links"
              : "Tap a questionnaire to see its questions and its fill link"
          }
          icon={FileQuestion}
        />

        <div role="tablist" aria-label="Questionnaire views" className="mb-4 inline-flex rounded-xl bg-cream-200 p-1">
          {(
            [
              { id: "questions", label: "Questionnaires", icon: ListChecks },
              { id: "responses", label: "Responses", icon: Inbox },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => tab !== id && showTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                tab === id ? "bg-cream-50 text-brand-500 shadow-soft" : "text-ink-500 hover:text-ink-700"
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {tab === "responses" ? (
          <QuestionnaireResponses key={responsesQ ?? "all"} initialQuestionnaire={responsesQ} />
        ) : (
        <>
        {/* One box per questionnaire file; tap a box to see its questions. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
          {QUESTIONNAIRES.map((q) => {
            const selected = q.slug === active;
            const Icon = q.image ? ImageIcon : ListChecks;
            return (
              <button
                key={q.slug}
                type="button"
                onClick={() => toggle(q.slug)}
                aria-expanded={selected}
                className={`surface-card p-4 text-left flex items-start gap-3 transition-all hover:shadow-lift hover:-translate-y-0.5 ${
                  selected ? "ring-2 ring-brand-500 bg-brand-50" : ""
                }`}
              >
                <span
                  className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                    selected ? "bg-brand-500 text-white" : "bg-cream-200 text-ink-500"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink-600 line-clamp-2">
                    <span className="text-brand-500 mr-1">Q{q.no}.</span>
                    {q.title}
                  </span>
                  <span className="block text-xs text-ink-400 mt-1">
                    {questionCount(q)} questions · {selected ? "Tap to close" : "Tap to open"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {current && (
          <div ref={contentRef} className="surface-card p-4 sm:p-5 animate-fade-in scroll-mt-4" key={current.slug}>
            <h2 className="text-base font-bold text-ink-600 mb-3">
              <span className="text-brand-500 mr-1">Q{current.no}.</span>
              {current.title}
            </h2>
            {/* Fill link for this questionnaire only. */}
            <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 p-3">
              <p className="text-xs font-semibold text-ink-500 mb-2">Fill link for Q{current.no}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  readOnly
                  value={publicLink(current.no)}
                  onFocus={(e) => e.target.select()}
                  className="input-base flex-1 min-w-0 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyLink(current.no)}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                  >
                    <Link2 className="w-3.5 h-3.5" /> Copy
                  </button>
                  <a
                    href={publicLink(current.no)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </a>
                  <button
                    type="button"
                    onClick={() => showTab("responses", current.no)}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                  >
                    <Inbox className="w-3.5 h-3.5" /> Responses
                  </button>
                </div>
              </div>
            </div>
            {current.stages && (
              <p className="text-xs text-ink-500 mb-3">
                Answered twice: {current.stages.join(" and ")}.
              </p>
            )}
            <QuestionnaireQuestions questionnaire={current} />
            {current.image && (
              <details className="mt-4">
                <summary className="text-xs font-semibold text-brand-500 cursor-pointer">See the printed form</summary>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.image}
                  alt={current.title}
                  className="mt-2 w-full max-w-4xl mx-auto rounded-lg border border-cream-300"
                />
              </details>
            )}
          </div>
        )}
        </>
        )}
      </div>
    </DashboardLayout>
  );
}
