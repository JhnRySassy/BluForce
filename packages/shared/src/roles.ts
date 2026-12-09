/** Admin roles and what each can do (matches W11 · Settings & team). */
export const AdminRole = { ADMIN: "admin", OPS: "ops", VERIFIER: "verifier", SUPPORT: "support", FINANCE: "finance" } as const;
export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];

export const Permission = {
  PROS_VERIFY: "pros.verify",
  BOOKINGS_MANAGE: "bookings.manage",
  DISPUTES_RESOLVE: "disputes.resolve",
  PAYOUTS_APPROVE: "payouts.approve",
  CATALOG_EDIT: "catalog.edit",
  PROMOS_MANAGE: "promos.manage",
  REVIEWS_MODERATE: "reviews.moderate",
  TEAM_MANAGE: "team.manage",
  PEOPLE_MANAGE: "people.manage",
  READ: "read",
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  admin: Object.values(Permission),
  ops: ["read", "pros.verify", "bookings.manage", "disputes.resolve", "catalog.edit", "promos.manage", "reviews.moderate", "people.manage"],
  verifier: ["read", "pros.verify"],
  support: ["read", "bookings.manage", "disputes.resolve", "promos.manage", "reviews.moderate", "people.manage"],
  finance: ["read", "payouts.approve", "promos.manage"],
};

export function roleCan(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
