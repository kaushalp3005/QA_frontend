import { FileText, ListChecks, type LucideIcon } from "lucide-react";

export interface MRMNavEntry {
  href: string;
  /** Sidebar label */
  title: string;
  docNo: string;
  icon: LucideIcon;
}

/** Forms of the MRM (management review meeting) section — feeds the sidebar. */
export const MRM_PAGES: MRMNavEntry[] = [
  { href: "/mrm/agenda", title: "MRM Agenda", docNo: "CFPLA.C1.F.12.a", icon: ListChecks },
  { href: "/mrm/minutes", title: "MRM Minutes", docNo: "CFPLA.C1.F.12", icon: FileText },
];
