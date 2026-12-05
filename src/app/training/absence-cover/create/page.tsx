"use client";
import { AbsenceCoverForm } from "@/components/forms/AbsenceCoverForm";
import DocBackButton from "@/components/documentations/DocBackButton";
import DocCreateForm from "@/components/documentations/DocCreateForm";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function Page() {
  return (
    <DashboardLayout>
      <DocBackButton />
      <DocCreateForm formType="absence-cover" FormComponent={AbsenceCoverForm} />
    </DashboardLayout>
  );
}
