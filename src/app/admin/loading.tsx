import { LoadingSkeleton } from "@/components/ui/states";

export default function AdminLoading() {
  return <main id="content" aria-label="Loading administration" className="mx-auto max-w-5xl px-5 py-9"><LoadingSkeleton /></main>;
}
