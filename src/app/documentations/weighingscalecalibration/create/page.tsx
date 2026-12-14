"use client";
import { Gauge } from "lucide-react";
import DocFormShell from "@/components/documentations/DocFormShell";
import DocCreateForm from "@/components/documentations/DocCreateForm";
import { WeighingScaleCalibrationForm } from "@/components/forms/WeighingScaleCalibrationForm";

// DocCreateForm loads ?duplicateFrom=<id> and adds Save Draft (lib/docDrafts).
export default function Page() {
  return (
    <DocFormShell
      title="Weighing Scale Calibration"
      docNo="CFPLA.C6.F.41"
      subtitle="Issue 04 · Rev 03 · 01/10/2025"
      icon={Gauge}
      width="full"
      note="Frequency: Daily — before starting production"
    >
      <DocCreateForm formType="weighingscalecalibration" FormComponent={WeighingScaleCalibrationForm} />
    </DocFormShell>
  );
}
