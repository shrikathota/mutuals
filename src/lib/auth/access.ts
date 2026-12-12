export type AccountAccess = {
  verified: boolean;
  onboarded: boolean;
  admin: boolean;
  /** Organisation accounts only host events; they never use member areas. */
  organisation?: boolean;
};

export type AccessArea = "guest" | "onboarding" | "dashboard" | "admin" | "host";

export function accessRedirect(area: AccessArea, account: AccountAccess | null) {
  if (area === "guest") {
    if (!account?.verified) return null;
    if (account.organisation) return "/host";
    return account.onboarded ? "/dashboard" : "/onboarding";
  }
  if (!account?.verified) return "/login";
  if (area === "admin") return account.admin ? null : "/forbidden";
  if (account.organisation) return area === "host" ? null : "/host";
  if ((area === "dashboard" || area === "host") && !account.onboarded) return "/onboarding";
  if (area === "onboarding" && account.onboarded) return "/dashboard";
  return null;
}
