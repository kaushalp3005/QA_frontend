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
 * MRM Agenda — CFPLA.C1.F.12.a. The meeting details box, then the numbered
 * agenda: each item is a Topic (printed bold) and its details.
 */

export const MRM_AGENDA_DOC = {
  no: "CFPLA.C1.F.12.a",
  format: "Minutes of management review meeting",
  issueDate: "02/11/2019",
  issueNo: "03",
  revisionDate: "01/10/2025",
  revisionNo: "02",
};

export interface AgendaItem {
  topic: string;
  details: string;
}

/** The standing agenda from the issued format — a new meeting starts from these. */
export const DEFAULT_AGENDA: AgendaItem[] = [
  { topic: "Review of Previous MRM Action Items", details: "Follow-up actions and timeframes from the previous management review." },
  { topic: "Food Safety Policy & Objectives", details: "Revisions of the policy, evaluation of established objectives, and understanding underlying reasons for any unmet objectives." },
  { topic: "Audit Results & Inspections", details: "Review of internal audits, external/third-party audits (BRCGS, SMETA), FSSAI regulatory inspections, and the effectiveness of implemented corrective actions." },
  { topic: "Customer Feedback & Complaints", details: "Analysis of customer/consumer feedback, resolution trends of hygiene/food safety complaints, and evaluation of external/internal communication effectiveness." },
  { topic: "Incidents, Recalls & Traceability", details: "Review of emergency situations, equipment breakdowns, product withdrawals, actual or mock recall performance, and out-of-specification materials." },
  { topic: "Supplier Performance & Material Non-Conformance", details: "Evaluation of the performance of external providers, vendor risk assessments/audits, and raw material/packaging rejections." },
  { topic: "HACCP, Food Defense & Authenticity", details: "Assessments of changing circumstances affecting food safety, effective control of CCPs/OPRPs, Food Defense (TACCP) plans, Food Fraud (VACCP) vulnerabilities, and continuous system updating activities." },
  { topic: "Evaluation of PRPs & Operational Performance", details: "Analysis of PRP verification activities, environmental swabbing, sanitation effectiveness, and mandatory FSSAI testing (IS 10500 water analysis & bi-annual product testing)." },
  { topic: "Resource & Infrastructure Requirements", details: "Assessment of facility working environments, infrastructure upgrades, hygienic design, equipment calibration/validation results, and manpower/budgetary needs." },
  { topic: "Training & Food Safety Culture", details: "Gap assessment of skills, retraining needs, evaluation of the site's Food Safety & Quality Culture Plan effectiveness, FoSTaC compliance, and verification of operator medical fitness/vaccination records." },
  { topic: "Scientific, Technical & Regulatory Updates", details: "Changes in external/internal context, developments in scientific information associated with scope products, and adherence to applicable legislation (FSSAI License validity, Form D1 Returns, and EPR compliance)." },
];

const DEFAULT_SENT_TO = "All Department Heads and BRCGS/HACCP/SEDEX/POSH/EMERGENCY Team Members.";
const DEFAULT_SENT_BY = "Food Safety Team Leader.";

interface Props {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

type Row = AgendaItem & { key: number };
let nextKey = 1;
const withKey = (a: AgendaItem): Row => ({ key: nextKey++, topic: a.topic ?? "", details: a.details ?? "" });

export function MRMAgendaForm({ initialData, onSubmit, isEdit }: Props = {}) {
  const seed = initialData;
  const [meetingDate, setMeetingDate] = useState<string>(seed?.meeting_date || "");
  const [timeFrom, setTimeFrom] = useState<string>(seed?.time_from || "");
  const [timeTo, setTimeTo] = useState<string>(seed?.time_to || "");
  const [location, setLocation] = useState<string>(seed?.location ?? "Conference room");
  const [chairedBy, setChairedBy] = useState<string>(seed?.chaired_by || "");
  const [noteTaker, setNoteTaker] = useState<string>(seed?.note_taker || "");
  const [mustAttend, setMustAttend] = useState<string>(seed?.must_attend ?? "All FST members");
  const [sentTo, setSentTo] = useState<string>(seed?.sent_to ?? DEFAULT_SENT_TO);
  const [sentBy, setSentBy] = useState<string>(seed?.sent_by ?? DEFAULT_SENT_BY);
  const [items, setItems] = useState<Row[]>(() =>
    (Array.isArray(seed?.agenda_items) ? seed!.agenda_items : DEFAULT_AGENDA).map(withKey)
  );
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const patch = (key: number, field: keyof AgendaItem, value: string) =>
    setItems((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const move = (idx: number, dir: -1 | 1) =>
    setItems((prev) => {
      const to = idx + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });

  const handleSubmit = async () => {
    if (!meetingDate) {
      alert("Proposed date is required.");
      return;
    }
    const agenda = items
      .map(({ topic, details }) => ({ topic: topic.trim(), details: details.trim() }))
      .filter((a) => a.topic || a.details);
    if (agenda.length === 0) {
      alert("Add at least one agenda topic.");
      return;
    }
    const payload: Record<string, any> = {
      // An edit keeps the record's own plant; a new one takes the selected plant.
      warehouse: seed?.warehouse || getStoredWarehouse(),
      meeting_date: meetingDate,
      time_from: timeFrom.trim() || null,
      time_to: timeTo.trim() || null,
      location: location.trim() || null,
      chaired_by: chairedBy.trim() || null,
      note_taker: noteTaker.trim() || null,
      must_attend: mustAttend.trim() || null,
      agenda_items: agenda,
      sent_to: sentTo.trim() || null,
      sent_by: sentBy.trim() || null,
    };
    setSubmitting(true);
    setSuccess(false);
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("mrm-agenda", payload);
        setSuccess(true);
      }
    } catch (e: any) {
      alert(e?.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5 pb-2">
      <DocHeader
        title="MRM Agenda — Management Review Meeting"
        docNo={MRM_AGENDA_DOC.no}
        meta={`Issue ${MRM_AGENDA_DOC.issueNo} · Rev ${MRM_AGENDA_DOC.revisionNo} · ${MRM_AGENDA_DOC.revisionDate}`}
      />

      <Section title="Meeting Details">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Proposed Date *">
            <input type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} className="input-base" />
          </Field>
          <Field label="Time From">
            <input type="text" value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)} className="input-base" placeholder="e.g. 11.00 am" />
          </Field>
          <Field label="Time To">
            <input type="text" value={timeTo} onChange={(e) => setTimeTo(e.target.value)} className="input-base" placeholder="e.g. 3.30 pm" />
          </Field>
          <Field label="Location" className="sm:col-span-3">
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="input-base" />
          </Field>
          <Field label="To be Chaired By" className="sm:col-span-3 lg:col-span-1">
            <input type="text" value={chairedBy} onChange={(e) => setChairedBy(e.target.value)} className="input-base" placeholder="e.g. Mr. Yash Gawdi & Mr. Rakesh Ratra" />
          </Field>
          <Field label="Proposed Note Taker" className="sm:col-span-3 lg:col-span-2">
            <input type="text" value={noteTaker} onChange={(e) => setNoteTaker(e.target.value)} className="input-base" placeholder="e.g. Mrs. Pooja Parkar" />
          </Field>
          <Field label="Who MUST Attend" className="sm:col-span-3">
            <input type="text" value={mustAttend} onChange={(e) => setMustAttend(e.target.value)} className="input-base" />
          </Field>
        </div>
      </Section>

      <Section title={`Agenda (${items.length})`} hint="Topic is printed in bold, followed by its details">
        <div className="space-y-3">
          {items.map((row, idx) => (
            <div key={row.key} className="rounded-xl border border-cream-300 bg-cream-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-xs font-bold text-brand-600">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="text"
                    value={row.topic}
                    onChange={(e) => patch(row.key, "topic", e.target.value)}
                    className="input-base font-semibold"
                    placeholder="Topic"
                    aria-label={`Agenda ${idx + 1} topic`}
                  />
                  <textarea
                    value={row.details}
                    onChange={(e) => patch(row.key, "details", e.target.value)}
                    rows={2}
                    className="input-base resize-y text-sm"
                    placeholder="Details / points to review"
                    aria-label={`Agenda ${idx + 1} details`}
                  />
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded-md p-1.5 text-ink-400 hover:bg-cream-200 disabled:opacity-30" aria-label={`Move agenda ${idx + 1} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} className="rounded-md p-1.5 text-ink-400 hover:bg-cream-200 disabled:opacity-30" aria-label={`Move agenda ${idx + 1} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <RemoveRowButton onClick={() => setItems((prev) => prev.filter((r) => r.key !== row.key))} label={`Remove agenda ${idx + 1}`} />
                </div>
              </div>
            </div>
          ))}
          <AddRowButton label="Add Topic" onClick={() => setItems((prev) => [...prev, withKey({ topic: "", details: "" })])} />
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

      <SubmitBar
        submitting={submitting}
        isEdit={isEdit}
        success={success}
        onSubmit={handleSubmit}
        note="Prepared by: FST · Approved by: FSTL"
      />
    </div>
  );
}
