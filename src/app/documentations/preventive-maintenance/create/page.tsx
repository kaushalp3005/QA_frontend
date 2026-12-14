"use client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DocBackButton from "@/components/documentations/DocBackButton";
import { PreventiveMaintenanceSheetForm } from "@/components/forms/PreventiveMaintenanceSheetForm";
import DocCreateForm from "@/components/documentations/DocCreateForm";

// Builds the sheet from the Maintenance app's own template and saves it in that
// app's shape, so the Maintenance team can open and continue it.
export default function Page() {
  return (
    <DashboardLayout>
      <DocBackButton />
      <DocCreateForm formType="preventive-maintenance" FormComponent={PreventiveMaintenanceSheetForm} />
    </DashboardLayout>
  );
}
