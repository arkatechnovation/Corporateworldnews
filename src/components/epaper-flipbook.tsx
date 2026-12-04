"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, Maximize2, X } from "lucide-react";
import { Brand } from "@/components/brand";
import type { PublicArticle } from "@/lib/types";

type EpaperFlipbookProps = {
  formattedDate: string;
  volumeLabel: string;
  lead?: PublicArticle;
  featured: PublicArticle[];
  extraArticles: PublicArticle[];
  marketSummary: string;
  editorsNote: string;
};

export function EpaperFlipbook({
  formattedDate,
  volumeLabel,
  lead,
  featured,
  extraArticles,
  marketSummary,
  editorsNote,
}: EpaperFlipbookProps) {
  const [page, setPage] = useState(1);
  const [clipped, setClipped] = useState<PublicArticle | null>(null);
  const totalPages = 3;

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
          maxWidth: 900,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="outline-button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{ padding: "7px 12px", fontSize: 12 }}
          >
            <ChevronLeft size={14} /> Prev Page
          </button>
          <span style={{ fontSize: 12, fontWeight: 600, padding: "0 8px" }}>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="outline-button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            style={{ padding: "7px 12px", fontSize: 12 }}
          >
            Next Page <ChevronRight size={14} />
          </button>
        </div>

        <button
          type="button"
          className="gold-button"
          onClick={() => window.print()}
          style={{ fontSize: 12, minHeight: 36, padding: "7px 14px" }}
        >
          <Download size={14} /> Download / Print PDF Edition
        </button>
      </div>

      <section className="epaper-issue">
        <Brand />
        <div className="epaper-edition">
          <span>{formattedDate.toUpperCase()}</span>
          <span>{volumeLabel}</span>
          <span>PAGE {page} · CLICK ANY REGION TO CLIP</span>
        </div>

        {page === 1 && (
          <>
            <div className="epaper-grid">
              {lead && (
                <div
                  onClick={() => setClipped(lead)}
                  style={{ cursor: "pointer", padding: 8, border: "1px dashed transparent" }}
                  title="Click to open story clipping"
                >
                  <span className="eyebrow">{lead.kicker || lead.topic}</span>
                  <h2>{lead.title}</h2>
                  <p>{lead.summary}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={lead.image} alt={lead.imageAlt} />
                </div>
              )}
              <div>
                {featured.map((article) => (
                  <article
                    key={article.slug}
                    onClick={() => setClipped(article)}
                    style={{ borderBottom: "1px solid var(--line)", padding: "12px 0", cursor: "pointer" }}
                    title="Click to open story clipping"
                  >
                    <span className="eyebrow">{article.topic}</span>
                    <h3 style={{ fontSize: 21, lineHeight: 1.2, marginTop: 5, display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span>{article.title}</span>
                      <Maximize2 size={13} style={{ flexShrink: 0, opacity: 0.5, marginTop: 4 }} />
                    </h3>
                  </article>
                ))}
              </div>
            </div>

            <div className="epaper-bottom">
              <div>
                <h3>Market Intelligence</h3>
                <p>{marketSummary}</p>
              </div>
              <div>
                <h3>The Editor’s Perspective</h3>
                <p>{editorsNote}</p>
              </div>
            </div>
          </>
        )}

        {page === 2 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
            {featured.concat(extraArticles).slice(0, 4).map((article) => (
              <article
                key={article.slug}
                onClick={() => setClipped(article)}
                style={{ border: "1px solid var(--line)", padding: 16, cursor: "pointer" }}
              >
                <span className="eyebrow">{article.topic}</span>
                <h3 style={{ fontSize: 22, lineHeight: 1.2, margin: "8px 0" }}>{article.title}</h3>
                <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>{article.summary}</p>
              </article>
            ))}
          </div>
        )}

        {page === 3 && (
          <div style={{ display: "grid", gap: 20 }}>
            <div style={{ background: "var(--gold-light)", padding: 20, borderLeft: "3px solid var(--gold)" }}>
              <span className="eyebrow">MARKET WRAP &amp; DESK BRIEF</span>
              <h3 style={{ fontSize: 24, margin: "8px 0" }}>Market Intelligence</h3>
              <p style={{ fontSize: 13, lineHeight: 1.7 }}>{marketSummary}</p>
            </div>
            <div style={{ border: "1px solid var(--line)", padding: 20 }}>
              <span className="eyebrow">EDITORIAL NOTE</span>
              <h3 style={{ fontSize: 24, margin: "8px 0" }}>From the Newsroom</h3>
              <p style={{ fontSize: 13, lineHeight: 1.7 }}>{editorsNote}</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {extraArticles.slice(0, 3).map((article) => (
                <article
                  key={article.slug}
                  onClick={() => setClipped(article)}
                  style={{ borderTop: "2px solid var(--gold)", paddingTop: 10, cursor: "pointer" }}
                >
                  <span className="eyebrow">{article.topic}</span>
                  <h4 style={{ fontSize: 16, marginTop: 6 }}>{article.title}</h4>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {clipped && (
        <div className="dialog-backdrop" onClick={() => setClipped(null)}>
          <section className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="dialog-close icon-button" onClick={() => setClipped(null)} aria-label="Close clipping">
              <X size={18} />
            </button>
            <span className="eyebrow">{clipped.kicker || clipped.topic} · ePAPER CLIPPING</span>
            <h2 style={{ fontSize: 28 }}>{clipped.title}</h2>
            <p style={{ marginBottom: 18 }}>{clipped.summary}</p>
            <Link href={`/article/${clipped.slug}`} className="gold-button" onClick={() => setClipped(null)}>
              Read Full Story
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
