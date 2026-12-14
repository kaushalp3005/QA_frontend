"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";
import DocFormShell from "@/components/documentations/DocFormShell";
import DailyCleaningForm from "@/components/forms/DailyCleaningTypeForm";
import { docsApi } from "@/lib/api/documentations";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { docNoForWarehouse, normalizeDCCRecord, withAllTabs, type DCCSection } from "@/lib/dailyCleaning";

export default function DailyCleaningChecklistCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateFrom = searchParams.get("duplicateFrom");
  const warehouse = getStoredWarehouse();

  // Every section of the month is filled in on this one page and saved as one record.
  const blank = useMemo(() => withAllTabs(warehouse), [warehouse]);

  // Duplicate mode: load a saved record's month and sections as a fresh, unsaved
  // record. initialRecordId is deliberately omitted so the form creates a new one.
  const [dupSections, setDupSections] = useState<DCCSection[] | null>(null);
  const [dupMonth, setDupMonth] = useState("");
  const [loadingRecord, setLoadingRecord] = useState(!!duplicateFrom);

  useEffect(() => {
    if (!duplicateFrom) return;
    setLoadingRecord(true);
    docsApi.get("dailycleaningchecklist", Number(duplicateFrom))
      .then((res) => {
        const rec = normalizeDCCRecord(res.data);
        setDupSections(withAllTabs(warehouse, rec.sections));
        setDupMonth(rec.month);
      })
      .catch((e) => console.error("Failed to load record to duplicate:", e))
      .finally(() => setLoadingRecord(false));
  }, [duplicateFrom, warehouse]);

  const docNo = docNoForWarehouse("CFPLA.C4.F.54", warehouse);

  if (loadingRecord) {
    return (
      <DocFormShell title="Daily Cleaning Checklist" docNo={docNo} icon={Sparkles} width="full">
        <div className="surface-card p-8 flex items-center justify-center gap-2 text-sm text-ink-500">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading record to duplicate…
        </div>
      </DocFormShell>
    );
  }

  const duplicating = !!duplicateFrom && !!dupSections;

  return (
    <DocFormShell
      title="Daily Cleaning Checklist"
      docNo={docNo}
      subtitle={
        duplicating
          ? `Duplicating record #${duplicateFrom}`
          : "Daily housekeeping log · every section of the month in one record"
      }
      icon={Sparkles}
      width="full"
      note={
        duplicating
          ? `Duplicating record #${duplicateFrom} — adjust the month and sections as needed, then Submit to save as a new record.`
          : undefined
      }
    >
      <DailyCleaningForm
        key={duplicating ? `dup-${duplicateFrom}` : "new"}
        sections={duplicating ? dupSections! : blank}
        formType="dailycleaningchecklist"
        initialMonth={duplicating ? dupMonth : undefined}
        onDone={() => router.push("/documentations/dailycleaningchecklist")}
      />
    </DocFormShell>
  );
}
