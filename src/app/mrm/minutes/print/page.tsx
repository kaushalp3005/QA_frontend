"use client";

import { Suspense } from "react";
import MRMMinutesSheet from "@/components/forms/MRMMinutesSheet";
import { PrintFrame, usePrintRecord, fmtDate } from "@/components/print/ControlledPrint";

/** Printed MRM Minutes — CFPLA.C1.F.12, A4 landscape (layout in MRMMinutesSheet). */

function MinutesPrint() {
  const { record, loading } = usePrintRecord("mrm-minutes");
  const count = (key: string) => (Array.isArray(record?.[key]) ? record![key].length : 0);

  return (
    <PrintFrame
      loading={loading}
      record={record}
      backHref="/mrm/minutes"
      landscape
      summary={record ? `MRM minutes ${fmtDate(record.meeting_date)} · ${count("minutes_items")} agenda items · ${count("outputs")} outputs` : ""}
    >
      {record && <MRMMinutesSheet record={record} />}
    </PrintFrame>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MinutesPrint />
    </Suspense>
  );
}
