"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";
import DocFormShell from "@/components/documentations/DocFormShell";
import DailyCleaningForm from "@/components/forms/DailyCleaningTypeForm";
import { docsApi } from "@/lib/api/documentations";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { DraftBanner } from "@/components/documentations/DraftBanner";
import { isDraftRecord } from "@/lib/docDrafts";
import { docNoForWarehouse, normalizeDCCRecord, withAllTabs, type DCCSection } from "@/lib/dailyCleaning";

export default function EditDailyCleaningChecklist() {
  const params = useParams();
  const id = Number(params.id);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [sections, setSections] = useState<DCCSection[] | null>(null);
  const [initialMonth, setInitialMonth] = useState("");
  // A draft is Continued here by any QC user of the plant (lib/docDrafts).
  const [isDraft, setIsDraft] = useState(false);
  const [warehouse, setWarehouse] = useState<string>(getStoredWarehouse());

  useEffect(() => {
    docsApi
      .get("dailycleaningchecklist", id)
      .then((res) => {
        const rec = normalizeDCCRecord(res.data);
        setIsDraft(isDraftRecord(res.data));
        const wh = res.data.warehouse || getStoredWarehouse();
        setWarehouse(wh);
        // A whole-month record (grid version 3) offers every tab of its plant. A
        // record saved before that holds one section only and is edited as such:
        // the month's other sections are separate records of their own.
        const wholeMonth = res.data?.grid?.version === 3;
        setSections(wholeMonth ? withAllTabs(wh, rec.sections) : rec.sections);
        setInitialMonth(rec.month);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          <p className="text-sm text-ink-400">Loading record…</p>
        </div>
      </div>
    );
  }

  if (notFound || !sections?.length) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-danger-600 font-semibold">Record not found.</p>
      </div>
    );
  }

  const single = sections.length === 1 ? sections[0] : null;

  return (
    <DocFormShell
      title={`${isDraft ? "Continue" : "Edit"}: ${single ? single.title : "Daily Cleaning Checklist"}`}
      docNo={docNoForWarehouse(single ? single.documentNo : "CFPLA.C4.F.54", warehouse)}
      subtitle="Daily Cleaning Checklist — Edit Mode"
      icon={Sparkles}
      width="full"
    >
      {isDraft && <DraftBanner />}
      <DailyCleaningForm
        isDraft={isDraft}
        sections={sections}
        formType="dailycleaningchecklist"
        initialMonth={initialMonth}
        monthReadOnly
        isEdit
        initialRecordId={id}
        onDone={(rid) => router.push(`/documentations/dailycleaningchecklist/${rid}`)}
      />
    </DocFormShell>
  );
}
