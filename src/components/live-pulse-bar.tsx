"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Radio } from "lucide-react";
import type { PublicBreakingAlert } from "@/lib/types";
import { formatRelativeTimeClient } from "@/lib/utils";

type LiveSummary = {
  slug: string;
  title: string;
  entryCount: number;
} | null;

export function LivePulseBar({
  initialAlerts,
  initialLive,
  latest,
}: {
  initialAlerts: PublicBreakingAlert[];
  initialLive: LiveSummary;
  latest?: PublicBreakingAlert;
}) {
  const [alerts, setAlerts] = useState<PublicBreakingAlert[]>(initialAlerts);
  const [activeLive, setActiveLive] = useState<LiveSummary>(initialLive);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const poll = window.setInterval(async () => {
      try {
        const res = await fetch("/api/pulse", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
        if (data.activeLive !== undefined) setActiveLive(data.activeLive);
      } catch {
        // silent background poll
      }
    }, 20000);
    return () => window.clearInterval(poll);
  }, []);

  useEffect(() => {
    if (alerts.length <= 1) return;
    const rotate = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % alerts.length);
    }, 7000);
    return () => window.clearInterval(rotate);
  }, [alerts.length]);

  const current = alerts[index % Math.max(1, alerts.length)] ?? latest;

  if (!current && !activeLive) return null;

  return (
    <div className="breaking-news-stack">
      {current && (
        <div className="breaking-news">
          <span className="breaking-label">
            <span className="gold-dot" />
            {current.label}
          </span>
          <Link href={current.targetUrl || "/latest"}>{current.headline}</Link>
          <span className="breaking-time">{formatRelativeTimeClient(current.startsAtIso)}</span>
          <Link href="/latest" className="breaking-more">
            Full coverage <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {activeLive && (
        <div className="live-blog-strip">
          <span className="live-pill">
            <Radio size={12} /> LIVE BLOG
          </span>
          <Link href={`/live/${activeLive.slug}`}>{activeLive.title}</Link>
          <span className="live-count">{activeLive.entryCount} updates</span>
          <Link href={`/live/${activeLive.slug}`} className="breaking-more">
            Follow live <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}
