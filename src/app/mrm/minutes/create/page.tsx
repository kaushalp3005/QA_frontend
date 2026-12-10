"use client";
import { MRMMinutesForm } from "@/components/forms/MRMMinutesForm";
import DocBackButton from "@/components/documentations/DocBackButton";
import DocCreateForm from "@/components/documentations/DocCreateForm";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function Page() {
  return (
    <DashboardLayout>
      <DocBackButton />
      <DocCreateForm formType="mrm-minutes" FormComponent={MRMMinutesForm} />
    </DashboardLayout>
  );
}
