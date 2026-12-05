"use client";
import { questionOf, type Questionnaire, type QuestionnaireSection } from "@/config/questionnaires";

/** Key of one answer: "<section index>-<question index>". */
export const answerKey = (si: number, qi: number) => `${si}-${qi}`;

interface Props {
  questionnaire: Questionnaire;
  /** Only these section indexes are shown (all when omitted). */
  sectionIndexes?: number[];
  /** Chosen option per answerKey. Omit to show the questions read-only. */
  answers?: Record<string, string>;
  onAnswer?: (key: string, option: string) => void;
  /** Questions left unanswered on a failed submit, outlined in red. */
  missing?: Set<string>;
}

/**
 * The questions of one questionnaire, numbered Q1, Q2 … per section, each with
 * its options as tappable boxes. Without `onAnswer` it is a read-only list.
 */
export default function QuestionnaireQuestions({ questionnaire, sectionIndexes, answers, onAnswer, missing }: Props) {
  const shown = questionnaire.sections
    .map((s, si) => [s, si] as [QuestionnaireSection, number])
    .filter(([, si]) => !sectionIndexes || sectionIndexes.includes(si));

  return (
    <div className="space-y-6">
      {shown.map(([section, si]) => (
        <div key={si}>
          {section.heading && <h3 className="text-sm font-bold text-ink-600 mb-3">{section.heading}</h3>}
          <ol className="space-y-3">
            {section.questions.map((raw, qi) => {
              const q = questionOf(section, raw);
              const key = answerKey(si, qi);
              const chosen = answers?.[key];
              const isMissing = missing?.has(key);
              const image = section.images?.[qi];
              return (
                <li
                  key={qi}
                  id={`q-${key}`}
                  className={`rounded-xl border p-3 sm:p-4 bg-white ${
                    isMissing ? "border-red-400 ring-2 ring-red-200" : "border-cream-300"
                  }`}
                >
                  <div className={image ? "flex flex-col sm:flex-row gap-3 sm:items-center" : ""}>
                    {image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image}
                        alt=""
                        loading="lazy"
                        className="w-full sm:w-44 max-h-48 sm:max-h-32 object-contain rounded-lg border border-cream-200 bg-cream-50 shrink-0"
                      />
                    )}
                    <p className="text-sm text-ink-700 font-medium">
                      <span className="text-brand-500 font-bold mr-1.5">Q{qi + 1}.</span>
                      {q.text}
                    </p>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {q.options.map((opt, oi) => {
                      const selected = chosen === opt;
                      return onAnswer ? (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => onAnswer(key, opt)}
                          aria-pressed={selected}
                          className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition text-left ${
                            selected
                              ? "bg-brand-500 border-brand-500 text-white shadow-soft"
                              : "bg-cream-50 border-cream-300 text-ink-600 hover:bg-cream-200"
                          }`}
                        >
                          {opt}
                        </button>
                      ) : (
                        <span
                          key={oi}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-cream-300 bg-cream-50 text-ink-500"
                        >
                          {opt}
                        </span>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}
