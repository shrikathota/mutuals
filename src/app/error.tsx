"use client";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="content" className="mx-auto max-w-lg px-5 py-12">
    <h1 className="mb-5 text-4xl">Something went wrong</h1>
    <ErrorMessage>We couldn’t load this page. Please try again.</ErrorMessage>
    <Button className="mt-5" onClick={reset}>Try again</Button>
  </main>;
}
