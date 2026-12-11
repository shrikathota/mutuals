import type { ReactNode } from "react";
import { checkAccess } from "@/lib/auth/account";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await checkAccess("admin");
  return children;
}
