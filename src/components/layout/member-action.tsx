"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";

export function MemberAction({ label, action, detail, variant = "outline" }: {
  label: string; action: () => Promise<{ error?: string }>; detail?: string; variant?: "default" | "outline" | "ghost";
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  return <div className="space-y-2">
    <Button variant={variant} type="button" disabled={pending} onClick={() => {
      setError("");
      setNotice("");
      start(async () => {
        const result = await action();
        if (result.error) setError(result.error);
        else if (detail) setNotice(detail);
      });
    }}>{pending ? "Saving…" : label}</Button>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </div>;
}
