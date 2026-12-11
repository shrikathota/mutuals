"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";

export async function changeDemoTable(input: unknown, operation: "advance" | "reset") {
  const id = z.uuid().safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current || process.env.MUTUALS_DEMO_MODE !== "true") return { error: "Evaluator controls are unavailable." };
  const result = operation === "advance" ? await current.supabase.rpc("move_demo_table_to_picking", { target_table: id.data })
    : operation === "reset" ? await current.supabase.rpc("reset_evaluator_table", { target_table: id.data }) : null;
  if (!result?.data || result.error) return { error: "This scenario is unavailable or your account cannot change it." };
  revalidatePath("/demo");
  revalidatePath("/dashboard", "layout");
  return {};
}
