/**
 * Super admins are qc_users.is_super_admin in the database (granted in
 * Settings) — there is no email list in code. The browser learns the flag from
 * the login response (stored with the user under "user") and refreshes it from
 * every /settings/my-permissions and /auth/permissions call (rememberSuperAdmin),
 * so a grant or removal reaches an open session on its next page load.
 * The backend reads the same flag (qc.middleware.auth) for everything it enforces.
 */
const USER_KEY = "user";

function storedUser(): { email?: string; is_super_admin?: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

/**
 * True when `email` is the signed-in account and that account is a super admin.
 * Only the signed-in account's flag is known in the browser, so any other email
 * answers false.
 */
export function isSuperAdmin(email?: string | null): boolean {
  if (!email) return false;
  const user = storedUser();
  return (
    !!user?.email &&
    user.email.trim().toLowerCase() === email.trim().toLowerCase() &&
    user.is_super_admin === true
  );
}

/** Store the signed-in account's current flag, as the server just reported it. */
export function rememberSuperAdmin(flag: unknown): void {
  if (typeof flag !== "boolean") return;
  const user = storedUser();
  if (!user || user.is_super_admin === flag) return;
  localStorage.setItem(USER_KEY, JSON.stringify({ ...user, is_super_admin: flag }));
}

export const COMPANIES = ["CFPL", "CDPL"] as const;
export type CompanyCode = (typeof COMPANIES)[number];

export const QC_MODULES: { code: string; label: string }[] = [
  { code: "dashboard", label: "Dashboard" },
  { code: "complaints", label: "Complaints" },
  { code: "license_tracker", label: "License Tracker" },
  { code: "vendor_coa", label: "Vendor COA" },
  { code: "rca_capa", label: "RCA/CAPA" },
  { code: "fishbone", label: "FishBone Method" },
  { code: "lab_reports", label: "Lab Reports" },
  { code: "documentations", label: "Documentations" },
  { code: "training", label: "Training" },
  { code: "ni_report", label: "NI Report" },
  // The stored module_code stays `section_1`: it is the key in
  // qc_module_permissions rows that already exist, so only the label moves.
  { code: "section_1", label: "Printing Label" },
  { code: "maintenance_work", label: "Maintenance Work" },
  { code: "batch_detection", label: "Batch Detection" },
  { code: "sop", label: "SOP" },
  { code: "mrm", label: "MRM" },
  { code: "npd_formulation", label: "NPD Formulations" },
];

export const PERMISSION_FLAGS = [
  "can_access",
  "can_view",
  "can_create",
  "can_edit",
  "can_delete",
] as const;
export type PermissionFlag = (typeof PERMISSION_FLAGS)[number];

export const PERMISSION_LABELS: Record<PermissionFlag, string> = {
  can_access: "Access",
  can_view: "View",
  can_create: "Create",
  can_edit: "Edit",
  can_delete: "Delete",
};
