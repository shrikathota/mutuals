"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { respondToInvite } from "@/lib/commerce/actions";

export function InviteResponse({ invite, experience }: { invite: string; experience: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const respond = (accept: boolean) => {
    setError("");
    start(async () => {
      try {
        const result = await respondToInvite({ invite, accept });
        if (result.error) setError(result.error);
        else if (accept) router.push(`/dashboard/experiences/${experience}/checkout`);
      } catch {
        setError("Could not update this invitation. Try again.");
      }
    });
  };
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={pending} onClick={() => respond(true)}>Accept</Button>
      <Button type="button" variant="outline" disabled={pending} onClick={() => respond(false)}>Decline</Button>
    </div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
  </div>;
}
