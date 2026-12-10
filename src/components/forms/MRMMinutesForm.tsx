"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import {
  AddRowButton,
  DocHeader,
  Field,
  RemoveRowButton,
  Section,
  SubmitBar,
} from "@/components/training/FormShell";

/**
 * MRM Minutes — CFPLA.C1.F.12, "Minutes of management review meeting".
 * The sheet is one table of numbered agenda sections (a bold title row, then
 * agenda points | responsibility | deadline | follow up and remarks), the
 * circulation lines, the "Output of the MRM" action table and the
 * Read & Accepted sign-off.
 */

export const MRM_MINUTES_DOC = {
  no: "CFPLA.C1.F.12",
  format: "Minutes of management review meeting",
  issueDate: "02/11/2019",
  issueNo: "03",
  revisionDate: "01/10/2025",
  revisionNo: "02",
};

export interface MinutesItem {
  topic: string;
  points: string;
  responsibility: string;
  deadline: string;
  remarks: string;
}

export interface MinutesOutput {
  particulars: string;
  responsibility: string;
  deadline: string;
  status: string;
}

const section = (topic: string, points: string, responsibility: string): MinutesItem => ({
  topic,
  points,
  responsibility,
  deadline: "",
  remarks: "",
});

/**
 * The standing sections of the issued format — a new set of minutes starts from
 * these, with the deadline and the follow up / remarks left to be written.
 */
export const DEFAULT_MINUTES: MinutesItem[] = [
  section(
    "Review of Previous MRM Action Items",
    "• Status update on pending actions.\n• Justification for delayed projects.\n• Verification of closed CAPAs.",
    "FST",
  ),
  section(
    "Review of Food Safety Policy & Objectives",
    "Food safety objectives for the year\nFood Safety Culture Objectives",
    "FSTL",
  ),
  section(
    "Audit Results & Inspections: Review of internal audits, external/third-party audits (BRCGS, SMETA), FSSAI regulatory inspections, and the effectiveness of implemented corrective actions.",
    "Summary of the monthly/quarterly internal GMP and hygiene audit scores, identifying the most frequent floor-level non-conformances (e.g., jewelry policy violations, housekeeping gaps).\nInternal Audits/External Audits",
    "FST",
  ),
  section(
    "Customer Feedback & Complaints: Analysis of customer/consumer feedback, resolution trends of hygiene/food safety complaints, and evaluation of external/internal communication effectiveness.",
    "Any withdrawal/recalls/complaints/non-conforming products",
    "FST",
  ),
  section(
    "Incidents, Recalls & Traceability: Review of emergency situations, equipment breakdowns, product withdrawals, actual or mock recall performance, and out-of-specification materials.",
    "Traceability\nEmergency situations/Incidents\nOut-of-specification products\nContinual improvement & evaluation",
    "FSTL",
  ),
  section(
    "Supplier Performance & Material Non-Conformance: Evaluation of the performance of external providers, vendor risk assessments/audits, and raw material/packaging rejections.",
    "RM/PM Vendor Risk Assessment and the execution of the annual supplier audit schedule.\nCommunication process\nExternal- to customers & then their effectiveness\nCommunication evaluation\nData analysis\nResponse mechanism",
    "QA",
  ),
  section(
    "HACCP, Food Defense & Authenticity: Assessments of changing circumstances affecting food safety, effective control of CCPs/OPRPs, Food Defense (TACCP) plans, Food Fraud (VACCP) vulnerabilities, and continuous system updating activities.",
    "Review of HACCP, VACCP & TACCP",
    "FST",
  ),
  section(
    "Resource & Infrastructure Requirements: Assessment of facility working environments, infrastructure upgrades, hygienic design, equipment calibration/validation results, and manpower/budgetary needs.",
    "Facility, working environment\n& infrastructure requirement\nmanpower or resource requirement\nRecord keeping\nKey performance evaluation\nImprovement strategies",
    "QA",
  ),
  section(
    "Performance/Effectiveness/Improvement of the food safety management system",
    "Performance effectives\nImprovement",
    "FST",
  ),
  section(
    "Evaluation of PRPs & Operational Performance: Analysis of PRP verification activities, environmental swabbing, sanitation effectiveness, and mandatory FSSAI testing (IS 10500 water analysis & bi-annual product testing).",
    "Bi-annually testing of samples as per FSSAI standard test & their study, survey analysis & record keeping.\nPacking material, environmental monitoring, calibration of equipment—\nShelf life & proficiency study",
    "FSTL",
  ),
  section(
    "Training & Food Safety Culture: Gap assessment of skills, retraining needs, evaluation of the site's Food Safety & Quality Culture Plan effectiveness, FoSTaC compliance, and verification of operator medical fitness/vaccination records.",
    "Internal & External Training Requirements-\nTraining on food fraud, food safety culture, food defense schedules for workers & supervisors for more awareness on food fraud have been planned and will be conducted as per schedule",
    "FSTL",
  ),
  section(
    "Scientific, Technical & Regulatory Updates: Changes in external/internal context, developments in scientific information associated with scope products, and adherence to applicable legislation (FSSAI License validity, Form D1 Returns, and EPR compliance).",
    "A new brand or New product\nScientific or regulatory /Legal updates\nNew certification",
    "FST",
  ),
];

const DEFAULT_SENT_TO = "All Department Heads and BRC Team Members.";
const DEFAULT_SENT_BY = "Food Safety Team Leader.";

interface Props {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

type ItemRow = MinutesItem & { key: number };
type OutputRow = MinutesOutput & { key: number };
let nextKey = 1;
const itemRow = (a: Partial<MinutesItem>): ItemRow => ({
  key: nextKey++,
  topic: a.topic ?? "",
  points: a.points ?? "",
  responsibility: a.responsibility ?? "",
  deadline: a.deadline ?? "",
  remarks: a.remarks ?? "",
});
const outputRow = (o: Partial<MinutesOutput>): OutputRow => ({
  key: nextKey++,
  particulars: o.particulars ?? "",
  responsibility: o.responsibility ?? "",
  deadline: o.deadline ?? "",
  status: o.status ?? "",
});

function swap<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const to = idx + dir;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[idx], next[to]] = [next[to], next[idx]];
  return next;
}

export function MRMMinutesForm({ initialData, onSubmit, isEdit }: Props = {}) {
  const seed = initialData;
  const [meetingDate, setMeetingDate] = useState<string>(seed?.meeting_date || "");
  const [items, setItems] = useState<ItemRow[]>(() =>
    (Array.isArray(seed?.minutes_items) ? seed!.minutes_items : DEFAULT_MINUTES).map(itemRow)
  );
  const [sentTo, setSentTo] = useState<string>(seed?.sent_to ?? DEFAULT_SENT_TO);
  const [sentBy, setSentBy] = useState<string>(seed?.sent_by ?? DEFAULT_SENT_BY);
  const [outputs, setOutputs] = useState<OutputRow[]>(() =>
    (Array.isArray(seed?.outputs) && seed!.outputs.length ? seed!.outputs : [{}]).map(outputRow)
  );
  const [acceptedBy, setAcceptedBy] = useState<string>(seed?.accepted_by || "");
  const [acceptedDate, setAcceptedDate] = useState<string>(seed?.accepted_date || "");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const patchItem = (key: number, field: keyof MinutesItem, value: string) =>
    setItems((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const patchOutput = (key: number, field: keyof MinutesOutput, value: string) =>
    setOutputs((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const handleSubmit = async () => {
    if (!meetingDate) {
      alert("Meeting date is required.");
      return;
    }
    const minutes = items
      .map(({ topic, points, responsibility, deadline, remarks }) => ({
        topic: topic.trim(),
        points: points.trim(),
        responsibility: responsibility.trim(),
        deadline: deadline.trim(),
        remarks: remarks.trim(),
      }))
      .filter((m) => m.topic || m.points || m.remarks);
    if (minutes.length === 0) {
      alert("Add at least one agenda item.");
      return;
    }
    const outs = outputs
      .map(({ particulars, responsibility, deadline, status }) => ({
        particulars: particulars.trim(),
        responsibility: responsibility.trim(),
        deadline: deadline.trim(),
        status: status.trim(),
      }))
      .filter((o) => o.particulars || o.responsibility || o.deadline || o.status);
    const payload: Record<string, any> = {
      // An edit keeps the record's own plant; a new one takes the selected plant.
      warehouse: seed?.warehouse || getStoredWarehouse(),
      meeting_date: meetingDate,
      minutes_items: minutes,
      sent_to: sentTo.trim() || null,
      sent_by: sentBy.trim() || null,
      outputs: outs,
      accepted_by: acceptedBy.trim() || null,
      accepted_date: acceptedDate || null,
    };
    setSubmitting(true);
    setSuccess(false);
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("mrm-minutes", payload);
        setSuccess(true);
      }
    } catch (e: any) {
      alert(e?.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  const moveBtn = "rounded-md p-1.5 text-ink-400 hover:bg-cream-200 disabled:opacity-30";

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5 pb-2">
      <DocHeader
        title="MRM Minutes — Minutes of Management Review Meeting"
        docNo={MRM_MINUTES_DOC.no}
        meta={`Issue ${MRM_MINUTES_DOC.issueNo} · Rev ${MRM_MINUTES_DOC.revisionNo} · ${MRM_MINUTES_DOC.revisionDate}`}
      />

      <Section title="Meeting">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Dated *">
            <input type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} className="input-base" />
          </Field>
        </div>
      </Section>

      <Section
        title={`Minutes (${items.length})`}
        hint="Each item prints as a bold title row, then Agenda Item | Responsibility | Deadline | Follow up and remarks"
      >
        <div className="space-y-3">
          {items.map((row, idx) => (
            <div key={row.key} className="rounded-xl border border-cream-300 bg-cream-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-xs font-bold text-brand-600">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <textarea
                    value={row.topic}
                    onChange={(e) => patchItem(row.key, "topic", e.target.value)}
                    rows={2}
                    className="input-base resize-y font-semibold"
                    placeholder="Agenda title (printed bold across the sheet)"
                    aria-label={`Item ${idx + 1} title`}
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <Field label="Agenda Item" className="sm:col-span-2">
                      <textarea
                        value={row.points}
                        onChange={(e) => patchItem(row.key, "points", e.target.value)}
                        rows={3}
                        className="input-base resize-y text-sm"
                        placeholder="Points to review, one per line"
                      />
                    </Field>
                    <Field label="Responsibility">
                      <input type="text" value={row.responsibility} onChange={(e) => patchItem(row.key, "responsibility", e.target.value)} className="input-base" placeholder="e.g. FST" />
                    </Field>
                    <Field label="Deadline">
                      <input type="text" value={row.deadline} onChange={(e) => patchItem(row.key, "deadline", e.target.value)} className="input-base" placeholder="e.g. Oct-27" />
                    </Field>
                    <Field label="Follow Up and Remarks" className="sm:col-span-4">
                      <textarea
                        value={row.remarks}
                        onChange={(e) => patchItem(row.key, "remarks", e.target.value)}
                        rows={5}
                        className="input-base resize-y text-sm"
                        placeholder="What was discussed and decided, one point per line"
                      />
                    </Field>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <button type="button" onClick={() => setItems((prev) => swap(prev, idx, -1))} disabled={idx === 0} className={moveBtn} aria-label={`Move item ${idx + 1} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setItems((prev) => swap(prev, idx, 1))} disabled={idx === items.length - 1} className={moveBtn} aria-label={`Move item ${idx + 1} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <RemoveRowButton onClick={() => setItems((prev) => prev.filter((r) => r.key !== row.key))} label={`Remove item ${idx + 1}`} />
                </div>
              </div>
            </div>
          ))}
          <AddRowButton label="Add Agenda Item" onClick={() => setItems((prev) => [...prev, itemRow({})])} />
        </div>
      </Section>

      <Section title="Circulation">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Sent To">
            <textarea value={sentTo} onChange={(e) => setSentTo(e.target.value)} rows={2} className="input-base resize-y" />
          </Field>
          <Field label="Sent By">
            <input type="text" value={sentBy} onChange={(e) => setSentBy(e.target.value)} className="input-base" />
          </Field>
        </div>
      </Section>

      <Section title={`Output of the MRM (${outputs.length})`} hint="Action points agreed in the meeting">
        <div className="space-y-3">
          {outputs.map((row, idx) => (
            <div key={row.key} className="rounded-xl border border-cream-300 bg-cream-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-xs font-bold text-brand-600">
                  {idx + 1}
                </span>
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-4">
                  <Field label="Particulars" className="sm:col-span-4">
                    <textarea value={row.particulars} onChange={(e) => patchOutput(row.key, "particulars", e.target.value)} rows={2} className="input-base resize-y text-sm" />
                  </Field>
                  <Field label="Responsibility">
                    <input type="text" value={row.responsibility} onChange={(e) => patchOutput(row.key, "responsibility", e.target.value)} className="input-base" placeholder="e.g. QC & Production" />
                  </Field>
                  <Field label="Deadline">
                    <input type="text" value={row.deadline} onChange={(e) => patchOutput(row.key, "deadline", e.target.value)} className="input-base" placeholder="e.g. Nov 2026 / Ongoing" />
                  </Field>
                  <Field label="Status / Follow-up" className="sm:col-span-2">
                    <textarea value={row.status} onChange={(e) => patchOutput(row.key, "status", e.target.value)} rows={1} className="input-base resize-y text-sm" placeholder="e.g. In process" />
                  </Field>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <button type="button" onClick={() => setOutputs((prev) => swap(prev, idx, -1))} disabled={idx === 0} className={moveBtn} aria-label={`Move output ${idx + 1} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setOutputs((prev) => swap(prev, idx, 1))} disabled={idx === outputs.length - 1} className={moveBtn} aria-label={`Move output ${idx + 1} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <RemoveRowButton onClick={() => setOutputs((prev) => prev.filter((r) => r.key !== row.key))} label={`Remove output ${idx + 1}`} />
                </div>
              </div>
            </div>
          ))}
          <AddRowButton label="Add Output" onClick={() => setOutputs((prev) => [...prev, outputRow({})])} />
        </div>
      </Section>

      <Section title="Read & Accepted">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Read & Accepted By" className="sm:col-span-2">
            <input type="text" value={acceptedBy} onChange={(e) => setAcceptedBy(e.target.value)} className="input-base" placeholder="Leave blank to sign on the printed copy" />
          </Field>
          <Field label="Date">
            <input type="date" value={acceptedDate} onChange={(e) => setAcceptedDate(e.target.value)} className="input-base" />
          </Field>
        </div>
      </Section>

      <SubmitBar
        submitting={submitting}
        isEdit={isEdit}
        success={success}
        onSubmit={handleSubmit}
        note="Prepared by: FSTL · Approved by: Managing Director"
      />
    </div>
  );
}
