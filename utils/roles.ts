export type Role =
  | "admin"
  | "observer"
  | "standard-user"
  | "super-admin"
  | "premium"
  | "internal";
export type Roles = Role[];

export const isAdmin = (roles: Roles) => roles.includes("admin");
export const isObserver = (roles: Roles) => roles.includes("observer");
export const isStandardUser = (roles: Roles) => roles.includes("standard-user");
export const isSuperAdmin = (roles: Roles) => roles.includes("super-admin");
export const isPremium = (roles: Roles) => roles.includes("premium");
export const isInternal = (roles: Roles) => roles.includes("internal");
