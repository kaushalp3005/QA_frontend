import {
  LayoutDashboard,
  FileText,
  BarChart3,
  Shield,
  Search,
  ClipboardCheck,
  ClipboardList,
  BookOpen,
  GraduationCap,
  Beaker,
  Wrench,
  HardHat,
  Printer,
  PhoneCall,
  ScanLine,
  FolderOpen,
  CalendarRange,
  Layers,
  ShieldAlert,
  Workflow,
  Users,
  FileCheck2,
  PackageCheck,
  Wheat,
  FlaskConical,
  type LucideIcon,
} from 'lucide-react'
import { TRAINING_PAGES } from '@/config/training-nav'
import { MRM_PAGES } from '@/config/mrm-nav'

/** One page inside a module, listed under its parent in the sidebar. Sub-items
 *  inherit the parent's moduleCode — a user who cannot view the module never
 *  sees the parent, so its children are unreachable too. */
export interface NavChild {
  name: string
  href: string
  icon: LucideIcon
}

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  /** Matches qc_module_permissions.module_code. Gates sidebar visibility via
   *  the user's can_view flag, and gates the page itself via ModuleGuard.
   *  Every item carries one — including Dashboard, which used to be shown to
   *  everyone unconditionally. */
  moduleCode: string
  /** Renders this item as an expanding group. Open when the current route is
   *  inside the module; the chevron toggles it from there. */
  children?: NavChild[]
}

/** Single source of truth for the module nav. Consumed by the sidebar and by
 *  the post-login landing resolver, so a user who cannot view Dashboard is
 *  never sent there. Order matters: the landing resolver picks the first entry
 *  the user can view. */
export const NAVIGATION: NavItem[] = [
  { name: 'Dashboard',       href: '/dashboard',       icon: LayoutDashboard, moduleCode: 'dashboard' },
  { name: 'Complaints',      href: '/complaints',      icon: FileText,        moduleCode: 'complaints' },
  // License Tracker hidden for now; uncomment to bring it back (also see src/app/license-tracker/layout.tsx).
  // { name: 'License Tracker', href: '/license-tracker', icon: Shield,          moduleCode: 'license_tracker' },
  { name: 'Vendor COA',      href: '/vendor-coa',      icon: ClipboardCheck,  moduleCode: 'vendor_coa' },
  { name: 'RCA / CAPA',      href: '/rca-capa',        icon: Search,          moduleCode: 'rca_capa' },
  { name: 'Fishbone',        href: '/fishbone',        icon: BarChart3,       moduleCode: 'fishbone' },
  { name: 'Lab Reports',     href: '/lab-reports',     icon: Beaker,          moduleCode: 'lab_reports' },
  { name: 'Documentations',  href: '/documentations',  icon: BookOpen,        moduleCode: 'documentations' },
  // View-only process flowcharts (CFPLA.C2.FC.01–03). Lives under /documentations,
  // so it shares that module's permission: whoever can see Documentations sees it.
  { name: 'Flowchart',       href: '/documentations/flowcharts', icon: Workflow, moduleCode: 'documentations' },
  // The four training forms hang off this entry rather than a second rail
  // inside the section. Built from TRAINING_PAGES so the sidebar, the hub
  // cards and the section itself cannot disagree about what exists.
  {
    name: 'Training',
    href: '/training',
    icon: GraduationCap,
    moduleCode: 'training',
    children: TRAINING_PAGES.map((p) => ({ name: p.shortTitle, href: p.href, icon: p.icon })),
  },
  // Management review meeting (MRM) forms. Own module code, so it is granted
  // separately from Training/Documentations in user permissions.
  {
    name: 'MRM',
    href: '/mrm',
    icon: Users,
    moduleCode: 'mrm',
    children: MRM_PAGES.map((p) => ({ name: p.title, href: p.href, icon: p.icon })),
  },
  { name: 'NI Report',       href: '/ni-report',       icon: ClipboardList,   moduleCode: 'ni_report' },
  { name: 'PM Inspection',   href: '/pm-inspection',   icon: Wrench,          moduleCode: 'pm_inspection' },
  // QC sign-off of the maintenance team's preventive-maintenance work orders
  // (mt_pm_work_order). view = see them, edit = approve or send back.
  { name: 'Maintenance Work', href: '/maintenance-work', icon: HardHat,        moduleCode: 'maintenance_work' },
  { name: 'Printing Label',  href: '/printing-label',  icon: Printer,         moduleCode: 'section_1' },
  // Photograph a printed pack label and check it against its order (Textract).
  { name: 'Batch Detection', href: '/batch-detection', icon: ScanLine,        moduleCode: 'batch_detection' },
  // SOP library: the W202 quality system documents as PDFs (S3 sop_records/).
  {
    name: 'SOP',
    href: '/sop',
    icon: FolderOpen,
    moduleCode: 'sop',
    children: [
      { name: 'SOP',             href: '/sop/sop',             icon: FileText },
      { name: 'Plan',            href: '/sop/plan',            icon: CalendarRange },
      { name: 'Program',         href: '/sop/program',         icon: Layers },
      { name: 'Risk Assessment', href: '/sop/risk-assessment', icon: ShieldAlert },
    ],
  },
  // Specification library: FG and RM specifications. Same documents API and
  // permission as the SOP library (module `sop`), shown as its own group.
  {
    name: 'Specification',
    href: '/specification',
    icon: FileCheck2,
    moduleCode: 'sop',
    children: [
      { name: 'FG Specification', href: '/specification/fg', icon: PackageCheck },
      { name: 'RM Specification', href: '/specification/rm', icon: Wheat },
    ],
  },
  // Product recipes per customer (ingredient + composition %).
  { name: 'NPD Formulations', href: '/npd-formulations', icon: FlaskConical, moduleCode: 'npd_formulation' },
  // AI voice-agent call log (quality calls + every safety issue). Its module
  // code is deliberately absent from QC_MODULES: the backend allows QC
  // super-admins only, so no one else can be granted it and the sidebar
  // filter below hides it for everybody except super admins.
  { name: 'Complaint Calls', href: '/complaint-calls', icon: PhoneCall,       moduleCode: 'complaint_calls' },
]
