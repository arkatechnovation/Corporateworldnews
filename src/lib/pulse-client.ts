"use client";

import type { PublicBreakingAlert, PublicMarketInstrument } from "./types";

type Pulse = {
  alerts: PublicBreakingAlert[];
  strip: PublicMarketInstrument[];
  activeLive: { slug: string; title: string; entryCount: number } | null;
};

const listeners = new Set<(data: Pulse) => void>();
let timer: number | undefined;
let pending = false;

async function poll() {
  if (pending || document.hidden) return;
  pending = true;
  try {
    const response = await fetch("/api/pulse", { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return;
    const data: Pulse = await response.json();
    for (const listener of listeners) listener(data);
  } catch {
    // Keep the last successful values until the next poll.
  } finally {
    pending = false;
  }
}

export function subscribePulse(listener: (data: Pulse) => void) {
  listeners.add(listener);
  timer ??= window.setInterval(poll, 30000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}
