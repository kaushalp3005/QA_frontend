"use client";

import { Suspense } from "react";
import { type AgendaItem } from "@/components/forms/MRMAgendaForm";
import MRMAgendaSheet from "@/components/forms/MRMAgendaSheet";
import { PrintFrame, usePrintRecord, fmtDate } from "@/components/print/ControlledPrint";

/** Printed MRM Agenda — CFPLA.C1.F.12.a, A4 portrait (layout in MRMAgendaSheet). */

function AgendaPrint() {
  const { record, loading } = usePrintRecord("mrm-agenda");
  const items: AgendaItem[] = Array.isArray(record?.agenda_items) ? record!.agenda_items : [];

  return (
    <PrintFrame
      loading={loading}
      record={record}
      backHref="/mrm/agenda"
      summary={record ? `MRM ${fmtDate(record.meeting_date)} · ${items.length} agenda items` : ""}
    >
      {record && <MRMAgendaSheet record={record} />}
    </PrintFrame>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AgendaPrint />
    </Suspense>
  );
}
