"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ArrowDownRight, TrendingUp } from "lucide-react";
import type { PublicMarketInstrument } from "@/lib/types";

const LightweightMarketChart = dynamic(
  () => import("@/components/lightweight-market-chart").then((m) => m.LightweightMarketChart),
  {
    ssr: false,
    loading: () => <div style={{ height: 110, background: "#fafaf8" }} />,
  }
);

type MoverTab = "Top gainers" | "Top losers" | "Most active";

export function MarketPanel({
  indices,
  gainers,
  losers,
  active,
}: {
  indices: PublicMarketInstrument[];
  gainers: PublicMarketInstrument[];
  losers: PublicMarketInstrument[];
  active: PublicMarketInstrument[];
}) {
  const [tab, setTab] = useState<MoverTab>("Top gainers");
  const [selectedSymbol, setSelectedSymbol] = useState<string>(indices[0]?.symbol || "NIFTY50");

  const activeIndex = indices.find((i) => i.symbol === selectedSymbol) ?? indices[0];
  const groups: Record<MoverTab, PublicMarketInstrument[]> = {
    "Top gainers": gainers,
    "Top losers": losers,
    "Most active": active,
  };

  return (
    <div className="market-panel">
      <div className="market-panel-title">
        <span>
          <TrendingUp size={17} /> MARKET SNAPSHOT
        </span>
        <span className="live-dot">TERMINAL SYNC</span>
      </div>

      {activeIndex && (
        <div className="market-chart" style={{ display: "block", padding: "12px 15px 6px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div>
              <span style={{ fontSize: 10, color: "#777", letterSpacing: "0.08em", display: "block" }}>
                {activeIndex.name}
              </span>
              <strong style={{ fontSize: 18, fontWeight: 600 }}>
                {activeIndex.price}{" "}
                <small className={activeIndex.up ? "market-gain" : "market-loss"}>
                  {activeIndex.changePct}
                </small>
              </strong>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {indices.slice(0, 3).map((idx) => (
                <button
                  key={idx.symbol}
                  type="button"
                  onClick={() => setSelectedSymbol(idx.symbol)}
                  style={{
                    fontSize: 9,
                    padding: "4px 7px",
                    border: "1px solid",
                    borderColor: activeIndex.symbol === idx.symbol ? "var(--gold)" : "var(--line)",
                    background: activeIndex.symbol === idx.symbol ? "var(--gold-light)" : "#fff",
                    color: activeIndex.symbol === idx.symbol ? "var(--gold-dark)" : "#666",
                  }}
                >
                  {idx.name}
                </button>
              ))}
            </div>
          </div>
          {activeIndex.sparklinePoints.length > 0 && (
            <LightweightMarketChart
              points={activeIndex.sparklinePoints}
              isUp={activeIndex.up}
              height={110}
            />
          )}
        </div>
      )}

      <div className="market-tabs" role="tablist" aria-label="Market movers">
        {(Object.keys(groups) as MoverTab[]).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={tab === key ? "active" : ""}
          >
            {key}
          </button>
        ))}
      </div>

      <div className="market-table">
        <div className="market-table-head">
          <span>COMPANY</span>
          <span>PRICE (₹)</span>
          <span>CHANGE</span>
        </div>
        {groups[tab].map((stock) => {
          const cleanSymbol = stock.symbol.replace("_ACTIVE", "");
          return (
            <div className="market-table-row" key={stock.symbol}>
              <div>
                <Link href={`/company/${cleanSymbol.toLowerCase()}`}>
                  <strong>{stock.name}</strong>
                </Link>
                <span>{cleanSymbol}</span>
              </div>
              <strong>{stock.price}</strong>
              <span className={stock.up ? "market-gain" : "market-loss"}>
                {stock.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                {stock.changePct}
              </span>
            </div>
          );
        })}
      </div>

      <div className="market-panel-footer">
        <span>Updated by Markets Desk</span>
        <Link href="/markets">
          Full Market Hub <ArrowUpRight size={13} />
        </Link>
      </div>
    </div>
  );
}
