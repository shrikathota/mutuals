"use client";

import { useEffect, useState } from "react";

export function formatTimeRemaining(event: number, now: number) {
  const minutes = Math.max(0, Math.ceil((event - now) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return minutes ? `${minutes}m` : "Now";
}

export function Countdown({ startsAt, renderedAt }: { startsAt: string; renderedAt: number }) {
  const [now, setNow] = useState(renderedAt);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return <time dateTime={startsAt} className="font-serif text-3xl tabular-nums">{formatTimeRemaining(Date.parse(startsAt), now)}</time>;
}
