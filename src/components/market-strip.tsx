import { TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { marketIndices } from "@/lib/data";

export function MarketStrip() { return <div className="market-strip"><div className="container market-strip-inner"><div className="market-label"><TrendingUp size={18} /><span>MARKET<br />PULSE</span></div><div className="market-items">{marketIndices.map((market) => <div className="market-item" key={market.name}><span className="market-name">{market.name}</span><div><strong>{market.value}</strong><span className={market.up ? "market-gain" : "market-loss"}>{market.up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{market.change}</span></div></div>)}</div><span className="market-disclaimer">Illustrative data<span>Market closed</span></span></div></div>; }
