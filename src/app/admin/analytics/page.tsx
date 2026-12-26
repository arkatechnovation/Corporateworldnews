"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3, Eye, FileText, Sparkles, Users } from "lucide-react";

type AnalyticsData = {
  kpis: {
    totalViews: number;
    publishedArticles: number;
    totalArticles: number;
    totalReaders: number;
    premiumReaders: number;
    conversionRate: number;
    totalSubscribers: number;
  };
  topArticles: Array<{
    id: number;
    slug: string;
    title: string;
    viewCount: number;
    isPremium: boolean;
    authorName: string;
    categoryName: string;
  }>;
  authorProductivity: Array<{
    authorId: number;
    authorName: string;
    roleTitle: string;
    articleCount: number;
    totalViews: number;
  }>;
  categoryStats: Array<{
    categoryId: number;
    categoryName: string;
    articleCount: number;
    totalViews: number;
  }>;
  subscriberSources: Array<{
    source: string;
    count: number;
  }>;
};

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/admin/analytics", { cache: "no-store" });
      if (res.ok && active) {
        setData(await res.json());
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return (
      <div className="admin-card" style={{ padding: 24 }}>
        Loading newsroom analytics…
      </div>
    );
  }

  const maxCatViews = Math.max(1, ...data.categoryStats.map((c) => c.totalViews));

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="admin-header">
        <div>
          <span className="eyebrow">PERFORMANCE & CONVERSION</span>
          <h1>Newsroom Analytics Dashboard</h1>
          <p>Track top-performing stories by views, author productivity, section reach, and subscriber conversion.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-metric-columns, repeat(4, minmax(0, 1fr)))", gap: 14 }}>
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#666" }}>
            <span>Total Article Views</span>
            <Eye size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{data.kpis.totalViews.toLocaleString("en-IN")}</div>
        </div>
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#666" }}>
            <span>Published Stories</span>
            <FileText size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
            {data.kpis.publishedArticles} <span style={{ fontSize: 13, color: "#777", fontWeight: 400 }}>/ {data.kpis.totalArticles}</span>
          </div>
        </div>
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#666" }}>
            <span>Premium Conversion</span>
            <Sparkles size={15} color="#946b2d" />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{data.kpis.conversionRate}%</div>
          <div style={{ fontSize: 11, color: "#777" }}>
            {data.kpis.premiumReaders} premium of {data.kpis.totalReaders} readers
          </div>
        </div>
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#666" }}>
            <span>Newsletter Subscribers</span>
            <Users size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{data.kpis.totalSubscribers.toLocaleString("en-IN")}</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1.4fr 1fr)", gap: 20, alignItems: "start" }}>
        <div className="admin-table-wrap">
          <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 8 }}>
            <BarChart3 size={16} />
            <strong>Top Performing Articles (by Views)</strong>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Headline</th>
                <th>Author</th>
                <th>Section</th>
                <th style={{ textAlign: "right" }}>Views</th>
              </tr>
            </thead>
            <tbody>
              {data.topArticles.map((art) => (
                <tr key={art.id}>
                  <td>
                    <Link href={`/admin/articles/${art.id}`} style={{ fontWeight: 600 }}>
                      {art.title}
                    </Link>
                    {art.isPremium && (
                      <span className="format-badge" style={{ marginLeft: 6, color: "#946b2d" }}>
                        PREMIUM
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: 12 }}>{art.authorName}</td>
                  <td style={{ fontSize: 12 }}>{art.categoryName}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{art.viewCount.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "grid", gap: 20 }}>
          <div className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Section Reach</h2>
            {data.categoryStats.map((cat) => (
              <div key={cat.categoryId} style={{ display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span>
                    <strong>{cat.categoryName}</strong> ({cat.articleCount})
                  </span>
                  <span>{cat.totalViews.toLocaleString("en-IN")} views</span>
                </div>
                <div style={{ height: 6, background: "#ece9e2", borderRadius: 3, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.round((cat.totalViews / maxCatViews) * 100)}%`,
                      height: "100%",
                      background: "var(--gold, #946b2d)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Acquisition / Referral Sources</h2>
            {data.subscriberSources.length === 0 ? (
              <p style={{ fontSize: 12, color: "#777" }}>No subscriber source data yet.</p>
            ) : (
              data.subscriberSources.map((src) => (
                <div key={src.source} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span style={{ textTransform: "capitalize" }}>{src.source}</span>
                  <strong>{src.count}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="admin-table-wrap">
        <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--line)" }}>
          <strong>Author Productivity Leaderboard</strong>
        </div>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Author</th>
              <th>Role</th>
              <th style={{ textAlign: "right" }}>Stories</th>
              <th style={{ textAlign: "right" }}>Total Views</th>
              <th style={{ textAlign: "right" }}>Avg Views / Story</th>
            </tr>
          </thead>
          <tbody>
            {data.authorProductivity.map((a) => (
              <tr key={a.authorId}>
                <td><strong>{a.authorName}</strong></td>
                <td style={{ fontSize: 12, color: "#666" }}>{a.roleTitle}</td>
                <td style={{ textAlign: "right" }}>{a.articleCount}</td>
                <td style={{ textAlign: "right", fontWeight: 600 }}>{a.totalViews.toLocaleString("en-IN")}</td>
                <td style={{ textAlign: "right" }}>
                  {a.articleCount > 0 ? Math.round(a.totalViews / a.articleCount).toLocaleString("en-IN") : 0}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
