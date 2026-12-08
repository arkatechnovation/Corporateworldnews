"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";
import type { PublicMarketInstrument } from "@/lib/types";
import { formatIstClock } from "@/lib/utils";

export function MarketStrip({ initialItems }: { initialItems: PublicMarketInstrument[] }) {
  const [items, setItems] = useState<PublicMarketInstrument[]>(initialItems);

  useEffect(() => {
    let cancelled = false;
    let timer: number;
    async function refresh() {
      try {
        const res = await fetch("/api/pulse", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.strip) && data.strip.length) {
          setItems(data.strip);
        }
      } catch {
        // silent background poll
      } finally {
        if (!cancelled) timer = window.setTimeout(refresh, 15000);
      }
    }
    void refresh();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);

  const lastUpdated = items[0]?.updatedAtIso
    ? `${formatIstClock(items[0].updatedAtIso)} IST`
    : "Live desk";

  return (
    <div className="market-strip">
      <div className="container market-strip-inner">
        <Link href="/markets" className="market-label">
          <TrendingUp size={18} />
          <span>
            MARKET
            <br />
            PULSE
          </span>
        </Link>
        <div className="market-items">
          {items.map((market) => (
            <Link href="/markets" className="market-item" key={market.symbol}>
              <span className="market-name">{market.name}</span>
              <div>
                <strong>{market.price}</strong>
                <span className={market.up ? "market-gain" : "market-loss"}>
                  {market.up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                  {market.changePct}
                </span>
              </div>
            </Link>
          ))}
        </div>
        <span className="market-disclaimer">
          Newsroom Terminal
          <span>Updated {lastUpdated}</span>
        </span>
      </div>
    </div>
  );
}
