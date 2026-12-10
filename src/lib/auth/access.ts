export type AccountAccess = {
  verified: boolean;
  onboarded: boolean;
  admin: boolean;
};

export function accessRedirect(area: "guest" | "onboarding" | "dashboard" | "admin", account: AccountAccess | null) {
  if (area === "guest") {
    if (!account?.verified) return null;
    return account.onboarded ? "/dashboard" : "/onboarding";
  }
  if (!account?.verified) return "/login";
  if (area === "admin") return account.admin ? null : "/forbidden";
  if (area === "dashboard" && !account.onboarded) return "/onboarding";
  if (area === "onboarding" && account.onboarded) return "/dashboard";
  return null;
}
