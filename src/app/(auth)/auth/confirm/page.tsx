import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { confirmEmailLink } from "@/lib/auth/actions";
import { emailLinkSchema } from "@/lib/validation/auth";

export const metadata = { title: "Confirm your email link", robots: { index: false, follow: false } };

export default async function Confirm({ searchParams }: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const query = await searchParams;
  const result = emailLinkSchema.safeParse({ tokenHash: query.token_hash, type: query.type });
  if (!result.success) redirect("/auth/invalid-link");
  const { tokenHash, type } = result.data;
  return <>
    <h1 className="text-4xl">{type === "recovery" ? "Continue to password reset" : "Verify your email"}</h1>
    <p className="my-4 text-muted">Confirm this request to continue to Mutuals.</p>
    <form action={confirmEmailLink}>
      <input type="hidden" name="tokenHash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <Button type="submit">{type === "recovery" ? "Continue" : "Verify email"}</Button>
    </form>
  </>;
}
