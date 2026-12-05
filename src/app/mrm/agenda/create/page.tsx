"use client";
import { MRMAgendaForm } from "@/components/forms/MRMAgendaForm";
import DocBackButton from "@/components/documentations/DocBackButton";
import DocCreateForm from "@/components/documentations/DocCreateForm";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function Page() {
  return (
    <DashboardLayout>
      <DocBackButton />
      <DocCreateForm formType="mrm-agenda" FormComponent={MRMAgendaForm} />
    </DashboardLayout>
  );
}
