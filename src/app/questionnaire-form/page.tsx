"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import QuestionnaireQuestions, {
  answerKey,
} from "@/components/training/QuestionnaireQuestions";
import {
  QUESTIONNAIRES,
  questionOf,
  type Questionnaire,
} from "@/config/questionnaires";

/*
 * Public training-questionnaire link — NO login (listed as public in
 * components/AuthGuard.tsx; the backend route is in main.py's _PUBLIC_PATHS).
 *
 * Each link is for ONE questionnaire: /questionnaire-form?q=3 shows only Q3.
 * There is no list to choose from here; staff pick the questionnaire in
 * /training/questionnaire and share its link.
 *
 * The person types their name and ID, picks the warehouse (A185 / W202), an
 * option for every question, and submits. The answers go to
 * qc_questionnaire_responses, one row per ID per warehouse, questionnaire N in
 * column qN.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const PERSON_KEY = "questionnaire_person";
const WAREHOUSES = ["A185", "W202"] as const;

/** Number in "(n)" of a scored option, e.g. "Agree (3) / सहमत (3)" → 3. */
const scoreOf = (option: string) => {
  const m = option.match(/\((\d+)\)/);
  return m ? Number(m[1]) : 0;
};

export default function PublicQuestionnairePage() {
  const [username, setUsername] = useState("");
  const [uniqueId, setUniqueId] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [activeNo, setActiveNo] = useState<number | null>(null);
  const [stage, setStage] = useState("");
  const [sectionIdx, setSectionIdx] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  // Remember who is filling, so several questionnaires need the name/ID once.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PERSON_KEY) || "{}");
      if (saved.username) setUsername(saved.username);
      if (saved.uniqueId) setUniqueId(saved.uniqueId);
      if (WAREHOUSES.includes(saved.warehouse)) setWarehouse(saved.warehouse);
    } catch {
      /* ignore */
    }
    const q = Number(new URLSearchParams(window.location.search).get("q"));
    if (QUESTIONNAIRES.some((x) => x.no === q)) setActiveNo(q);
    setReady(true);
  }, []);

  const current: Questionnaire | null = useMemo(
    () => QUESTIONNAIRES.find((q) => q.no === activeNo) ?? null,
    [activeNo],
  );

  // Sections to answer: one chosen section for staff-type forms, else all.
  const sectionIndexes = useMemo(() => {
    if (!current) return [];
    if (current.chooseSection) return sectionIdx === null ? [] : [sectionIdx];
    return current.sections.map((_, i) => i);
  }, [current, sectionIdx]);

  const answer = (key: string, option: string) => {
    setAnswers((a) => ({ ...a, [key]: option }));
    setMissing((m) => {
      if (!m.has(key)) return m;
      const n = new Set(m);
      n.delete(key);
      return n;
    });
  };

  const submit = async () => {
    if (!current) return;
    setError("");
    const name = username.trim();
    const id = uniqueId.trim();
    if (!name || !id) {
      setError(
        "Please enter your name and ID at the top. / कृपया ऊपर अपना नाम और ID भरें।",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!warehouse) {
      setError("Choose your warehouse: A185 or W202. / अपना वेयरहाउस चुनें।");
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (current.stages && !stage) {
      setError(
        "Choose Before Training or After Training. / प्रशिक्षण से पहले या बाद चुनें।",
      );
      return;
    }
    if (current.chooseSection && sectionIdx === null) {
      setError("Choose your staff type. / अपना स्टाफ प्रकार चुनें।");
      return;
    }

    const rows: {
      no: string;
      section?: string;
      question: string;
      answer: string;
    }[] = [];
    const notAnswered = new Set<string>();
    let total = 0;
    for (const si of sectionIndexes) {
      const section = current.sections[si];
      section.questions.forEach((raw, qi) => {
        const key = answerKey(si, qi);
        const q = questionOf(section, raw);
        const chosen = answers[key];
        if (!chosen) {
          notAnswered.add(key);
          return;
        }
        total += scoreOf(chosen);
        rows.push({
          no: `Q${qi + 1}`,
          ...(section.heading ? { section: section.heading } : {}),
          question: q.text,
          answer: chosen,
        });
      });
    }
    if (notAnswered.size) {
      setMissing(notAnswered);
      setError(
        `${notAnswered.size} question(s) not answered. / ${notAnswered.size} प्रश्नों का उत्तर नहीं दिया गया।`,
      );
      document
        .getElementById(`q-${Array.from(notAnswered)[0]}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/public/questionnaire/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: name,
          unique_id: id,
          warehouse,
          questionnaire_no: current.no,
          questionnaire_title: current.title,
          stage: current.stages ? stage : null,
          answers: rows,
          total_score: current.scored ? total : null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          typeof body.detail === "string"
            ? body.detail
            : "Could not save. Please try again.",
        );
      }
      localStorage.setItem(
        PERSON_KEY,
        JSON.stringify({ username: name, uniqueId: id, warehouse }),
      );
      setJustSaved(true);
      setAnswers({});
      setStage("");
      setSectionIdx(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-100">
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
        <header className="flex items-center gap-3 mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/candor-logo.jpg"
            alt="Candor Foods"
            className="h-10 w-auto rounded"
          />
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-ink-700">
              Training Questionnaire
            </h1>
            <p className="text-xs text-ink-400">
              प्रशिक्षण प्रश्नावली — Candor Foods
            </p>
          </div>
        </header>

        {ready && !current && (
          <div className="surface-card p-5 text-sm text-ink-600">
            This link does not open a questionnaire. Please ask for the
            questionnaire link again.
            <br />
            यह लिंक किसी प्रश्नावली को नहीं खोलता। कृपया प्रश्नावली का लिंक दोबारा मांगें।
          </div>
        )}

        {current && justSaved && (
          <div className="surface-card p-5 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <p className="text-base font-bold text-ink-700">
              Thank you! Your answers are saved.
            </p>
            <p className="text-sm text-ink-500 mt-1">
              धन्यवाद! आपके उत्तर सेव हो गए।
            </p>
            <p className="text-xs text-ink-400 mt-3">
              Q{current.no}. {current.title}
            </p>
            <button
              type="button"
              onClick={() => {
                setJustSaved(false);
                setUsername("");
                setUniqueId("");
                setError("");
                setMissing(new Set());
              }}
              className="btn-secondary mt-4"
            >
              Fill again for another person / किसी और के लिए भरें
            </button>
          </div>
        )}

        {current && !justSaved && (
          <>
            {/* Who is filling */}
            <div className="surface-card p-4 mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-ink-500">
                  Name / नाम *
                </span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={200}
                  className="input-base w-full mt-1"
                  placeholder="Your full name"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-ink-500">
                  Unique ID / आईडी *
                </span>
                <input
                  value={uniqueId}
                  onChange={(e) => setUniqueId(e.target.value)}
                  maxLength={100}
                  className="input-base w-full mt-1"
                  placeholder="Employee / ID number"
                />
              </label>
            </div>

            <div
              ref={formRef}
              className="surface-card p-4 sm:p-5 animate-fade-in scroll-mt-4"
              key={current.no}
            >
              <h2 className="text-base font-bold text-ink-600 mb-4">
                <span className="text-brand-500 mr-1">Q{current.no}.</span>
                {current.title}
              </h2>

              <div className="mb-4">
                <p className="text-xs font-semibold text-ink-500 mb-2">
                  Warehouse / वेयरहाउस *
                </p>
                <div className="flex flex-wrap gap-2">
                  {WAREHOUSES.map((w) => (
                    <label
                      key={w}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer select-none ${
                        warehouse === w
                          ? "bg-ink-600 border-ink-600 text-white"
                          : "bg-cream-50 border-cream-300 text-ink-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={warehouse === w}
                        onChange={() => setWarehouse(warehouse === w ? "" : w)}
                        className="h-4 w-4 accent-current"
                      />
                      {w}
                    </label>
                  ))}
                </div>
              </div>

              {current.stages && (
                <div className="mb-4">
                  <p className="text-xs font-semibold text-ink-500 mb-2">
                    Evaluation / मूल्यांकन *
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {current.stages.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStage(s)}
                        aria-pressed={stage === s}
                        className={`px-3 py-2 rounded-lg text-sm font-semibold border ${
                          stage === s
                            ? "bg-ink-600 border-ink-600 text-white"
                            : "bg-cream-50 border-cream-300 text-ink-600"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current.chooseSection && (
                <div className="mb-4">
                  <p className="text-xs font-semibold text-ink-500 mb-2">
                    Your staff type / आपका स्टाफ प्रकार *
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {current.sections.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSectionIdx(i);
                          setAnswers({});
                          setMissing(new Set());
                        }}
                        aria-pressed={sectionIdx === i}
                        className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${
                          sectionIdx === i
                            ? "bg-ink-600 border-ink-600 text-white"
                            : "bg-cream-50 border-cream-300 text-ink-600"
                        }`}
                      >
                        {s.heading}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <QuestionnaireQuestions
                questionnaire={current}
                sectionIndexes={sectionIndexes}
                answers={answers}
                onAnswer={answer}
                missing={missing}
              />

              {current.image && (
                <details className="mt-4">
                  <summary className="text-xs font-semibold text-brand-500 cursor-pointer">
                    See the printed form / छपा हुआ फॉर्म देखें
                  </summary>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={current.image}
                    alt={current.title}
                    className="mt-2 w-full rounded-lg border border-cream-300"
                  />
                </details>
              )}
            </div>

            <div className="sticky bottom-0 z-20 mt-4 rounded-xl border border-cream-300 bg-white/95 backdrop-blur shadow-[0_-4px_16px_rgba(0,0,0,0.08)] p-3">
              {error && (
                <p className="text-xs font-semibold text-red-600 mb-2">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={submit}
                disabled={saving}
                className="btn-primary w-full inline-flex items-center justify-center gap-2"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {saving ? "Saving…" : "Submit / जमा करें"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
