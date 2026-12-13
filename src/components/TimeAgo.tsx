"use client";

import { useSyncExternalStore } from "react";
import { timeAgo } from "@/lib/api";

const noChange = () => () => {};

// "12 މިނިޓު ކުރިން" style time, worked out in the reader's browser so it is right at
// the moment they look. The page as built shows the date instead (`date`).
export default function TimeAgo({ iso, date, className }: { iso: string; date: string; className?: string }) {
  const inBrowser = useSyncExternalStore(noChange, () => true, () => false);
  return (
    <time className={className} dateTime={iso}>
      {inBrowser ? timeAgo(iso) : date}
    </time>
  );
}
