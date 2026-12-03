"use client";
import { useState } from "react";
import { ArrowUpRight, ArrowDownRight, TrendingUp } from "lucide-react";
import { stockData } from "@/lib/data";

export function MarketPanel() {
  const [tab, setTab] = useState<keyof typeof stockData>("Top gainers");
  return <div className="market-panel"><div className="market-panel-title"><span><TrendingUp size={17} /> MARKET SNAPSHOT</span><span className="live-dot">ILLUSTRATIVE</span></div><div className="market-chart"><div><span>NIFTY 50</span><strong>25,342.80 <small>+0.72%</small></strong></div><svg viewBox="0 0 180 40" role="img" aria-label="Illustrative Nifty 50 upward trend"><path d="M0 34 12 30 24 33 36 23 48 27 60 18 72 22 84 15 96 19 108 10 120 14 132 8 144 12 156 5 168 8 180 2" fill="none" stroke="#d9a760" strokeWidth="2"/><path d="M0 39H180" stroke="#e6e5e1" strokeWidth="1" /></svg></div><div className="market-tabs" role="tablist" aria-label="Market movers">{Object.keys(stockData).map((key) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key as keyof typeof stockData)} className={tab === key ? "active" : ""}>{key}</button>)}</div><div className="market-table"><div className="market-table-head"><span>COMPANY</span><span>PRICE (₹)</span><span>CHANGE</span></div>{stockData[tab].map((stock) => <div className="market-table-row" key={stock.symbol}><div><strong>{stock.name}</strong><span>{stock.symbol}</span></div><strong>{stock.value}</strong><span className={stock.up ? "market-gain" : "market-loss"}>{stock.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{stock.change}</span></div>)}</div><div className="market-panel-footer"><span>Values for illustrative purposes only.</span><a href="/markets">Explore markets <ArrowUpRight size={13} /></a></div></div>;
}
