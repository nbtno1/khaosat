import type { UserRole } from "@/models/User";

export type AdminResource =
  | "progress"
  | "analytics"
  | "campaigns"
  | "duplicates"
  | "proposals"
  | "catalog"
  | "questions"
  | "users"
  | "usersPage"
  | "smtp"
  | "reportArchives"
  | "guide"
  | "logs"
  | "export"
  | "campaignOverview"
  | "duplicateOverview"
  | "duplicateDecision"
  | "catalogBrowse";

export const DEMO_ROLES: UserRole[] = [
  "TECHNICAL_ADMIN",
  "SCHOOL_VIEWER",
  "LOCAL_COORDINATOR",
];

export function canAccessAdmin(
  role: UserRole,
  resource: AdminResource,
  method = "GET"
): boolean {
  if (role === "TECHNICAL_ADMIN") return true;
  if (resource === "duplicateDecision") {
    return role === "SCHOOL_VIEWER" && method === "PATCH";
  }
  if (role === "SCHOOL_VIEWER") {
    if (resource === "users") return method === "POST";
    if (resource === "usersPage") return method === "GET";
    if (resource === "proposals") return ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method);
  }
  if (method !== "GET") return false;
  if (role === "SCHOOL_VIEWER") {
    return [
      "progress",
      "analytics",
      "guide",
      "campaignOverview",
      "duplicateOverview",
      "catalogBrowse",
      "export",
    ].includes(resource);
  }
  if (role === "LOCAL_COORDINATOR") {
    return ["progress", "analytics", "proposals", "guide", "export"].includes(resource);
  }
  return ["progress", "analytics", "guide"].includes(resource);
}

export function resourceForAdminPage(pathname: string): AdminResource | null {
  const pages: Array<[string, AdminResource]> = [
    ["/admin/dashboard", "progress"],
    ["/admin/analytics", "analytics"],
    ["/admin/campaigns", "campaignOverview"],
    ["/admin/reviews/duplicates", "duplicateOverview"],
    ["/admin/training-proposals", "proposals"],
    ["/admin/administrative-units", "catalogBrowse"],
    ["/admin/questions", "questions"],
    ["/admin/users", "usersPage"],
    ["/admin/guide", "guide"],
    ["/admin/audit-logs", "logs"],
  ];
  return (
    pages.find(([p]) => pathname === p || pathname.startsWith(p + "/"))?.[1] ??
    null
  );
}

export function resolveProvinceScope(
  role: UserRole,
  codes: string[],
  requested?: string
): string | undefined {
  if (role !== "LOCAL_COORDINATOR") return requested;
  const assigned = codes.filter(Boolean);
  if (!assigned.length) {
    throw new Error(
      "Tài khoản chưa được gán địa bàn. Vui lòng liên hệ Cục CNTT."
    );
  }
  if (requested && !assigned.includes(requested)) {
    throw new Error("Địa bàn yêu cầu nằm ngoài phạm vi được cấp.");
  }
  return requested || assigned[0];
}
