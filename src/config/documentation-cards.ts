// Cards on the Documentations page. Also the option list for "KPI / Tracking
// Method" on Food Safety Objectives, which links an objective to the records
// it is measured from — so a new card shows up there without another edit.
import type { WarehouseCode } from '@/lib/warehouseAccess'
import {
  BookOpen,
  Search,
  FileText,
  ShieldAlert,
  Scan,
  ClipboardCheck,
  Scale,
  Wrench,
  Sparkles,
  Hammer,
  ListChecks,
  GitBranch,
  HeartPulse,
  Flame,
  Gauge,
  Droplets,
  AlertTriangle,
  Users,
  PackageCheck,
  Siren,
  Eye,
  Thermometer,
  CalendarRange,
  Truck,
  Package,
  Beaker,
  EyeOff,
  Cross,
  Compass,
  Sun,
  Lightbulb,
  Bug,
  TrendingDown,
  CircleSlash,
  Recycle,
  Trash2,
  TestTube2,
  Brush,
  Target,
  HeartHandshake,
} from 'lucide-react'

export type DocItem = {
  href: string
  title: string
  description: string
  icon: typeof BookOpen
  category: 'CCP' | 'QC' | 'Hygiene' | 'Maintenance' | 'Safety' | 'Records'
  tone?: 'brand' | 'warning' | 'ink'
  /**
   * Plants this format exists at. Omit for a document used at every plant —
   * a plant-specific one is hidden from the grid elsewhere (and its pages are
   * gated by <DocWarehouseGate>, with the backend refusing the requests too).
   */
  warehouses?: WarehouseCode[]
}

export const DOCS: DocItem[] = [
  { href: '/documentations/flowcharts', title: 'Flowcharts', description: 'Process flowcharts — Plain/Seasoned/Roasting, Bar Line, Blanched (CFPLA.C2.FC.01–03), view only', icon: GitBranch, category: 'Records' },
  { href: '/documentations/food-safety-objectives', title: 'Food Safety Objectives', description: 'Safety, Authenticity, Legality and Quality Objectives with monthly tracking (CFPLA.C1.F.11)', icon: Target, category: 'Records' },
  { href: '/documentations/food-safety-culture-evaluation', title: 'Food Safety Culture Evaluation', description: 'Food Safety Culture Development Plan — quarterly scoring of the culture objectives (CFPLA.C1.P.04a)', icon: HeartHandshake, category: 'Records' },
  { href: '/documentations/metaldetector', title: 'Metal Detector', description: 'CCP calibration, Monitoring and Verification Record', icon: ShieldAlert, category: 'CCP', tone: 'warning' },
  { href: '/documentations/xray', title: 'X-Ray', description: 'X-Ray Detection Monitoring and Verification Record', icon: Scan, category: 'CCP', tone: 'warning' },
  { href: '/documentations/ipqc', title: 'IPQC', description: 'In-Process Quality Control Monitoring and Verification Record', icon: ClipboardCheck, category: 'QC' },
  { href: '/documentations/productweightcheck', title: 'Product Weight Check', description: 'Product Weight and Sealing Check Record', icon: Scale, category: 'QC' },
  { href: '/documentations/productiontoolissuance', title: 'Production Tool Issuance', description: 'Production Tools Issuance and Integrity Check Record', icon: Wrench, category: 'Maintenance' },
  { href: '/documentations/dailycleaningchecklist', title: 'Daily Cleaning Checklist', description: 'Daily Cleaning Checklists (Floor, Toilet, Facility, Changing Room, Storage, Service Floor)', icon: Sparkles, category: 'Hygiene' },
  { href: '/documentations/equipmentcleaningsanitation', title: 'Equipment Cleaning & Sanitation', description: 'Equipment Cleaning and Sanitation Record', icon: Brush, category: 'Hygiene' },
  { href: '/documentations/preproductioninspection', title: 'Pre-Production Inspection', description: 'Pre-Production Inspection Checklist (Floor, Basements, First/Second Floor, Terrace)', icon: ListChecks, category: 'QC' },
  { href: '/documentations/lineclearancerecord', title: 'Line Clearance Record', description: 'Product Changeover Line Clearance Record', icon: GitBranch, category: 'QC' },
  { href: '/documentations/personalhygienecheckup', title: 'Personal Hygiene & Health', description: 'Personal Hygiene and Health Checkup Record', icon: HeartPulse, category: 'Hygiene' },
  { href: '/documentations/roastingtemperature', title: 'Roasting Temperature & Time', description: 'CCP Monitoring and Verification of Roasting Temperature and Time', icon: Flame, category: 'CCP', tone: 'warning' },
  { href: '/documentations/weighingscalecalibration', title: 'Weighing Scale Calibration', description: 'In-house Weighing Scale Calibration Record', icon: Gauge, category: 'Maintenance' },
  { href: '/documentations/water-analysis', title: 'Water Analysis', description: 'Water Analysis Record (CFPLA.C4.F.04)', icon: Droplets, category: 'QC' },
  { href: '/documentations/incident-report', title: 'Food Safety Incident Report', description: 'Food Safety Incident Report Register (CFPLA.C5.F.05)', icon: AlertTriangle, category: 'Safety', tone: 'warning' },
  { href: '/documentations/safety-meeting', title: 'Food Safety Meeting Minutes', description: 'Food Safety Meeting Minutes (CFPLA.C.F.09)', icon: Users, category: 'Records' },
  { href: '/documentations/new-product-verification', title: 'New Product Verification', description: 'New Product Verification (CFPLA.C5.F.13)', icon: PackageCheck, category: 'QC' },
  { href: '/documentations/mock-drill', title: 'Emergency Mock Drill', description: 'Emergency Fire Evacuation Mock Drill (CFPLA.C4.F.14)', icon: Siren, category: 'Safety', tone: 'warning' },
  { href: '/documentations/gmp-ghp-inspection', title: 'Monthly GMP & GHP Inspection', description: 'Monthly Facility (GMP) & GHP Inspection (CFPLA.C3.F.15)', icon: Eye, category: 'Hygiene' },
  { href: '/documentations/temperature-humidity', title: 'Temperature & Humidity', description: 'Temperature & Humidity Record Register (CFPLA.C6.F.17)', icon: Thermometer, category: 'Records' },
  { href: '/documentations/inprocess-qc-record', title: 'In-process QC Record', description: 'In-process Quality Check Record (CFPLA.C6.F.18)', icon: ClipboardCheck, category: 'QC' },
  { href: '/documentations/inprocess-qc-after-processing', title: 'In-process QC — After Processing', description: 'In-Process Quality Check Record - After processing (CFPLB.C5.F.11)', icon: ClipboardCheck, category: 'QC', warehouses: ['A185'] },
  { href: '/documentations/ccp-puffer', title: 'CCP Puffer Monitoring', description: 'Monitoring and Verification of CCP - Puffer (CFPLB.C2.F.62)', icon: Flame, category: 'CCP', tone: 'warning', warehouses: ['A185'] },
  { href: '/documentations/gmp-schedule', title: 'Monthly GMP Schedule', description: 'Monthly Facility GMP & GHP Inspection Schedule (CFPLA.C3.F.23)', icon: CalendarRange, category: 'Hygiene' },
  { href: '/documentations/inward-rm-check', title: 'Inward Raw Material Check', description: 'Inward Raw Material Check Records (CFPLA.C5.F.25)', icon: Package, category: 'QC' },
  { href: '/documentations/fg-chemical-analysis', title: 'FG Chemical Analysis', description: 'Finished Good Chemical Analysis (CFPLA.C5.F.26)', icon: Beaker, category: 'QC' },
  { href: '/documentations/eyewash-refill', title: 'Eye Wash Bottle Refilling', description: 'Eye Wash Bottle Refilling Record (CFPLA.C7.F.27)', icon: EyeOff, category: 'Safety' },
  { href: '/documentations/first-aid-box', title: 'First Aid Box', description: 'First Aid Box Record (CFPLA.C7.F.29)', icon: Cross, category: 'Safety' },
  { href: '/documentations/traceability', title: 'Traceability Report', description: 'Traceability Report (CFPLA.C3.F.30)', icon: Compass, category: 'Records' },
  { href: '/documentations/mock-recall', title: 'Mock Recall', description: 'Mock Recall Format (CFPLA.C3.F.31)', icon: Siren, category: 'Records' },
  { href: '/documentations/lux-monitoring', title: 'Lux Monitoring', description: 'Lux Monitoring Record (CFPLA.C4.F.32)', icon: Sun, category: 'Maintenance' },
  { href: '/documentations/pre-weighing', title: 'Pre Weighing Check', description: 'Pre Weighing Check Record (CFPLA.C6.F.34)', icon: Scale, category: 'QC' },
  { href: '/documentations/fly-catcher', title: 'Daily Fly Catcher Check', description: 'Daily Checks for Fly Catcher - Inhouse (CFPLA.C7.F.37)', icon: Bug, category: 'Hygiene' },
  { href: '/documentations/daily-pest-inspection', title: 'Daily Pest Inspection', description: 'Daily Pest Inspection Report (CFPLA.C4.F.47 / CFPLB.C4.RA.04)', icon: Bug, category: 'Hygiene' },
  { href: '/documentations/ccp-roasting-bar', title: 'CCP Roasting (Bar Line)', description: 'CCP Roasting Temp & Time - Bar Line (CFPLA.C2.F.43)', icon: Flame, category: 'CCP', tone: 'warning' },
  { href: '/documentations/vehicle-inspection', title: 'Incoming Vehicle Inspection', description: 'Incoming Vehicle Inspection Record (CFPLA.C3.F.45)', icon: Truck, category: 'QC' },
  { href: '/documentations/outgoing-vehicle-inspection', title: 'Outgoing Vehicle Inspection', description: 'Outgoing Vehicle Inspection Record (CFPLA.C5.F.46)', icon: Truck, category: 'QC' },
  { href: '/documentations/glass-brittle-check', title: 'Glass & Brittle Check', description: 'Glass and Brittle Check Record (CFPLA.C4.F.48)', icon: TrendingDown, category: 'Safety' },
  { href: '/documentations/tube-light-monitoring', title: 'Tube light Monitoring', description: 'Tube light Monitoring Record (CFPLA.C4.F.69)', icon: Lightbulb, category: 'Safety', warehouses: ['W202', 'JAIPUR'] },
  { href: '/documentations/preventive-maintenance', title: 'Preventive Maintenance', description: 'Preventive Maintenance Checklist - Monthly (CFPLA.C4.F.50a/b)', icon: Hammer, category: 'Maintenance' },
  { href: '/documentations/new-equipment-clearance', title: 'New Equipment Clearance', description: 'New Equipment Clearance (Commissioning) Record (CFPLA.C4.F.51)', icon: PackageCheck, category: 'Maintenance' },
  { href: '/documentations/waste-disposal', title: 'Waste Disposal', description: 'Waste Disposal Record (CFPLA.C4.F.52)', icon: Trash2, category: 'Hygiene' },
  { href: '/documentations/chemical-preparation', title: 'Chemical Preparation', description: 'Chemical Preparation Record - Housekeeping (CFPLA.C4.F.53)', icon: TestTube2, category: 'Hygiene' },
  { href: '/documentations/deep-cleaning', title: 'Deep Cleaning', description: 'Housekeeping Deep Cleaning Record (CFPLA.C4.F.55)', icon: Sparkles, category: 'Hygiene' },
  { href: '/documentations/non-conforming-product', title: 'Non Conforming Product', description: 'Product Non Conformity / Rejection Record (CFPLA.C5.F.57)', icon: CircleSlash, category: 'QC', tone: 'warning' },
  { href: '/documentations/rework-recycling', title: 'Re-Work / Re-Cycling / Re-Packing', description: 'Re-Work / Re-Cycling / Re-Packing Record (CFPLA.C5.F.58)', icon: Recycle, category: 'QC' },
]

