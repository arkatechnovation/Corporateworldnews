"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, TrendingUp } from "lucide-react";
import type { PublicMarketInstrument, SparklinePoint } from "@/lib/types";

const LightweightMarketChart = dynamic(
  () => import("@/components/lightweight-market-chart").then((m) => m.LightweightMarketChart),
  { ssr: false, loading: () => <div style={{ height: 240, background: "#fafaf8" }} /> }
);

type ChartRange = "1W" | "1M" | "6M" | "1Y";

export function MarketsHubClient({
  indices,
  commodities,
  currencies,
  gainers,
  losers,
  active,
}: {
  indices: PublicMarketInstrument[];
  commodities: PublicMarketInstrument[];
  currencies: PublicMarketInstrument[];
  gainers: PublicMarketInstrument[];
  losers: PublicMarketInstrument[];
  active: PublicMarketInstrument[];
}) {
  const chartable = [...indices, ...commodities, ...currencies];
  const [selectedSymbol, setSelectedSymbol] = useState(chartable[0]?.symbol || "NIFTY50");
  const [range, setRange] = useState<ChartRange>("1M");
  const [customPoints, setCustomPoints] = useState<Record<string, SparklinePoint[]>>({});
  const [loadingChart, setLoadingChart] = useState(false);

  const selected = chartable.find((c) => c.symbol === selectedSymbol) ?? chartable[0];

  const [moverTab, setMoverTab] = useState<"gainers" | "losers" | "active">("gainers");
  const moverRows =
    moverTab === "gainers" ? gainers : moverTab === "losers" ? losers : active;

  async function selectChart(sym: string, nextRange: ChartRange) {
    setSelectedSymbol(sym);
    setRange(nextRange);
    const cacheKey = `${sym}:${nextRange}`;
    if (customPoints[cacheKey]) return;

    setLoadingChart(true);
    try {
      const res = await fetch(`/api/markets/chart?symbol=${encodeURIComponent(sym)}&range=${nextRange}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.points) && data.points.length) {
          setCustomPoints((prev) => ({ ...prev, [cacheKey]: data.points }));
        }
      }
    } finally {
      setLoadingChart(false);
    }
  }

  const chartPoints =
    customPoints[`${selected?.symbol}:${range}`] || selected?.sparklinePoints || [];

  return (
    <div>
      <div className="markets-hub-grid">
        <div className="markets-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
            <div>
              <span className="eyebrow">BENCHMARK TRACKER · QUOTES MAY BE DELAYED</span>
              <h2 style={{ fontSize: 28, margin: "4px 0 2px" }}>{selected?.name || "NIFTY 50"}</h2>
              {selected && (
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <strong style={{ fontSize: 26 }}>{selected.price}</strong>
                  <span className={selected.up ? "market-gain" : "market-loss"} style={{ fontSize: 13 }}>
                    {selected.up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    {selected.changePct}
                  </span>
                </div>
              )}
            </div>
            <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {(["1W", "1M", "6M", "1Y"] as ChartRange[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => selected && void selectChart(selected.symbol, r)}
                    className={range === r ? "gold-button" : "outline-button"}
                    style={{ minHeight: 26, padding: "3px 8px", fontSize: 10 }}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {chartable.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => void selectChart(item.symbol, range)}
                    className={selected?.symbol === item.symbol ? "gold-button" : "outline-button"}
                    style={{ minHeight: 28, padding: "4px 9px", fontSize: 11 }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingChart ? (
            <div style={{ height: 240, display: "flex", alignItems: "center", justifyContent: "center", color: "#888", fontSize: 12 }}>
              Loading {range} market series…
            </div>
          ) : chartPoints.length > 0 ? (
            <LightweightMarketChart
              points={chartPoints}
              isUp={selected?.up ?? true}
              height={240}
            />
          ) : null}
        </div>

        <div className="markets-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span className="eyebrow">
              <TrendingUp size={13} style={{ display: "inline", marginRight: 5 }} />
              EQUITY MOVERS
            </span>
            <span style={{ fontSize: 10, color: "#888" }}>NSE / BSE</span>
          </div>

          <div className="market-tabs" style={{ padding: 0, marginBottom: 8 }}>
            <button
              className={moverTab === "gainers" ? "active" : ""}
              onClick={() => setMoverTab("gainers")}
            >
              Top Gainers
            </button>
            <button
              className={moverTab === "losers" ? "active" : ""}
              onClick={() => setMoverTab("losers")}
            >
              Top Losers
            </button>
            <button
              className={moverTab === "active" ? "active" : ""}
              onClick={() => setMoverTab("active")}
            >
              Most Active
            </button>
          </div>

          <div className="market-table" style={{ padding: 0 }}>
            <div className="market-table-head">
              <span>COMPANY</span>
              <span>PRICE (₹)</span>
              <span>CHANGE</span>
            </div>
            {moverRows.map((row) => {
              const cleanSymbol = row.symbol.replace("_ACTIVE", "");
              return (
                <div className="market-table-row" key={row.symbol}>
                  <div>
                    <Link href={`/company/${cleanSymbol.toLowerCase()}`}>
                      <strong>{row.name}</strong>
                    </Link>
                    <span>{cleanSymbol}</span>
                  </div>
                  <strong>{row.price}</strong>
                  <span className={row.up ? "market-gain" : "market-loss"}>
                    {row.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {row.changePct}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="markets-instruments-grid">
        {chartable.map((item) => (
          <button
            key={item.symbol}
            type="button"
            className="instrument-tile"
            style={{ textAlign: "left" }}
            onClick={() => void selectChart(item.symbol, range)}
          >
            <span className="eyebrow">{item.group.toUpperCase()}</span>
            <strong style={{ display: "block", fontSize: 15, margin: "4px 0" }}>{item.name}</strong>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 16 }}>{item.price}</strong>
              <span className={item.up ? "market-gain" : "market-loss"}>{item.changePct}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
