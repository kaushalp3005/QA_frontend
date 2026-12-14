"use client";
import { Flame } from "lucide-react";
import DocFormShell from "@/components/documentations/DocFormShell";
import { CCPRoastingBarLine } from "@/components/forms/CFPLA_QCOperationsForms";
import DocCreateForm from "@/components/documentations/DocCreateForm";

/**
 * Dates and times are fixed on this form for everyone: a copy made with
 * Recreate takes today's date and the times it is filled in, not the source's.
 */
const clearDatesAndTimes = (r: Record<string, any>) => ({
  ...r,
  rows: Array.isArray(r.rows)
    ? r.rows.map((row: Record<string, any>) => ({
        ...row,
        date: "",
        in_time: "",
        out_time: "",
        monitoring: Array.isArray(row.monitoring)
          ? row.monitoring.map((m: Record<string, any>) => ({ ...m, obs_time: "" }))
          : row.monitoring,
      }))
    : r.rows,
});

export default function Page() {
  return (
    <DocFormShell
      title="CCP Roasting (Bar Line)"
      docNo="CFPLA.C2.F.43"
      subtitle="Monitoring & Verification of CCP — Roasting Temp & Time"
      icon={Flame}
      width="full"
    >
      <DocCreateForm formType="ccp-roasting-bar" FormComponent={CCPRoastingBarLine} transformDuplicate={clearDatesAndTimes} />
    </DocFormShell>
  );
}
