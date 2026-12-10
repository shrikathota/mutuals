import type { ReactNode } from "react";
import { checkAccess } from "@/lib/auth/account";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await checkAccess("dashboard");
  return children;
}
