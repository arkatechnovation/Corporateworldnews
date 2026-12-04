"use client";

import "./macro-wire-widgets.css";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Globe2, Rss } from "lucide-react";
import type { PublicMacroIndicator, PublicWireItem } from "@/lib/types";
import { formatRelativeTimeClient, wireHref } from "@/lib/utils";

export function MacroScorecard({ items }: { items: PublicMacroIndicator[] }) {
  if (!items.length) return null;
  const macroItems = items.filter((i) => i.code.startsWith("IN_"));
  const fxItems = items.filter((i) => i.code.startsWith("FX_"));

  return (
    <section className="editorial-section" aria-label="Macro Economy & Central Bank FX">
      <div className="section-heading">
        <div>
          <span className="section-mark" />
          <h2>Macro & Central Bank Data</h2>
          <span className="section-eyebrow">WORLD BANK & ECB REFERENCE RATES</span>
        </div>
        <Link href="/markets" className="text-link">
          Markets Hub <ArrowUpRight size={15} />
        </Link>
      </div>

      <div className="macro-grid">
        {macroItems.map((m) => (
          <div key={m.code} className="macro-card">
            <span className="eyebrow">{m.period}</span>
            <strong className="macro-val">{m.value}</strong>
            <div className="macro-label">{m.label}</div>
            <span className="macro-src">{m.source}</span>
          </div>
        ))}
        {fxItems.map((f) => (
          <div key={f.code} className="macro-card macro-card--fx">
            <span className="eyebrow">
              <Globe2 size={10} style={{ display: "inline", marginRight: 4 }} />
              {f.period}
            </span>
            <strong className="macro-val">{f.value}</strong>
            <div className="macro-label">{f.label}</div>
            <span className="macro-src">{f.source}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function OpenNewsWireBand({
  items,
  showAll = false,
}: {
  items: PublicWireItem[];
  showAll?: boolean;
}) {
  const [source, setSource] = useState("All");
  const sources = ["All", ...Array.from(new Set(items.map((i) => i.source)))];
  const selectedSource = sources.includes(source) ? source : "All";
  const filtered = (selectedSource === "All" ? items : items.filter((i) => i.source === source)).slice(
    0,
    showAll ? 40 : 8
  );

  return (
    <section className="editorial-section" aria-label="Live Regulatory and Business Wire">
      <div className="section-heading">
        <div>
          <span className="section-mark" />
          <h2>India & World Wire</h2>
          <span className="section-eyebrow">MARKETS · MONETARY POLICY · WORLD NEWS</span>
        </div>
        {!showAll && (
          <Link href="/wire" className="text-link">
            Full live wire <ArrowUpRight size={15} />
          </Link>
        )}
      </div>

      <div className="feed-filters" style={{ marginBottom: 16 }}>
        {sources.map((src) => (
          <button
            key={src}
            type="button"
            className={selectedSource === src ? "active" : ""}
            onClick={() => setSource(src)}
          >
            {src}
          </button>
        ))}
      </div>

      {!items.length && <p>Waiting for the first publisher updates.</p>}
      <div className="wire-grid">
        {filtered.map((item) => (
          <article key={item.id} className="wire-card">
            <div className="wire-meta">
              <span className="eyebrow">
                <Rss size={10} style={{ display: "inline", marginRight: 4 }} />
                {item.source}
              </span>
              <span>{formatRelativeTimeClient(item.publishedAtIso)}</span>
            </div>
            <h3>
              <Link href={wireHref(item.id)}>
                {item.title}
              </Link>
            </h3>
            {item.summary && <p>{item.summary}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
