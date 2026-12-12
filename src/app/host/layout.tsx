import type { ReactNode } from "react";
import { checkAccess } from "@/lib/auth/account";

export default async function HostLayout({ children }: { children: ReactNode }) {
  await checkAccess("host");
  return children;
}
