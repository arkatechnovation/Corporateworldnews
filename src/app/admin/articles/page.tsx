"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useTable,
  tableFeatures,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import { Plus, Search, ExternalLink } from "lucide-react";

type AdminArticleRow = {
  id: number;
  slug: string;
  title: string;
  status: string;
  categoryName: string;
  categorySlug: string;
  authorName: string;
  isPremium: boolean;
  isBreaking: boolean;
  updatedAt: string;
};

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, AdminArticleRow>();

export default function AdminArticlesPage() {
  const [rows, setRows] = useState<AdminArticleRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadArticles = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/admin/articles?${params}`, { cache: "no-store", signal });
      if (!res.ok) throw new Error("Could not load articles. Please try again.");
      const data = await res.json();
      if (signal?.aborted) return;
      setRows(data.articles || []);
      setHasMore(Boolean(data.hasMore));
      setSelectedIds([]);
    } catch (err) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : "Could not load articles.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void loadArticles(controller.signal), 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadArticles]);

  const quickToggle = useCallback(
    async (id: number, patch: Record<string, unknown>) => {
      setError("");
      try {
        const res = await fetch(`/api/admin/articles/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Could not update article.");
        }
        await loadArticles();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update article.");
      }
    },
    [loadArticles]
  );

  async function runBulk(action: string) {
    if (!selectedIds.length) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/articles/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Could not update selected articles.");
      }
      setSelectedIds([]);
      await loadArticles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update selected articles.");
    } finally {
      setBusy(false);
    }
  }

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "select",
          header: () => (
            <input
              type="checkbox"
              aria-label="Select all articles"
              checked={rows.length > 0 && selectedIds.length === rows.length}
              onChange={(e) =>
                setSelectedIds(e.target.checked ? rows.map((r) => r.id) : [])
              }
            />
          ),
          cell: ({ row }) => (
            <input
              type="checkbox"
              aria-label={`Select ${row.original.title}`}
              checked={selectedIds.includes(row.original.id)}
              onChange={(e) =>
                setSelectedIds((prev) =>
                  e.target.checked
                    ? [...prev, row.original.id]
                    : prev.filter((id) => id !== row.original.id)
                )
              }
            />
          ),
        }),
        columnHelper.accessor("title", {
          header: "Headline",
          cell: (info) => {
            const r = info.row.original;
            return (
              <div>
                <Link href={`/admin/articles/${r.id}`} style={{ fontWeight: 600, fontSize: 13 }}>
                  {r.title}
                </Link>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>
                  /{r.slug} · {r.authorName}
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor("categoryName", {
          header: "Section",
          cell: (info) => <span>{info.getValue()}</span>,
        }),
        columnHelper.accessor("status", {
          header: "Status",
          cell: (info) => {
            const r = info.row.original;
            return <span className={`status-pill ${r.status}`}>{r.status.replaceAll("_", " ")}</span>;
          },
        }),
        columnHelper.accessor("isPremium", {
          header: "Tier",
          cell: (info) => {
            const r = info.row.original;
            return (
              <button
                type="button"
                onClick={() => void quickToggle(r.id, { isPremium: !r.isPremium })}
                style={{
                  fontSize: 10,
                  padding: "3px 7px",
                  border: "1px solid var(--line)",
                  background: r.isPremium ? "var(--gold-light)" : "#fff",
                  color: r.isPremium ? "var(--gold-dark)" : "#777",
                }}
              >
                {r.isPremium ? "PREMIUM" : "FREE"}
              </button>
            );
          },
        }),
        columnHelper.display({
          id: "actions",
          header: "Actions",
          cell: ({ row }) => (
            <div style={{ display: "flex", gap: 8 }}>
              <Link href={`/admin/articles/${row.original.id}`} className="text-link">
                Edit
              </Link>
              {row.original.status === "published" && (
                <Link href={`/article/${row.original.slug}`} target="_blank" className="text-link">
                  Live <ExternalLink size={11} />
                </Link>
              )}
            </div>
          ),
        }),
      ]),
    [quickToggle, rows, selectedIds]
  );

  const table = useTable({
    features,
    data: rows,
    columns,
  });

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">NEWS STORIES</span>
          <h1>Articles</h1>
          <p>Find a story, open it to edit, or select stories to publish or archive together.</p>
        </div>
        <Link href="/admin/articles/new" className="gold-button">
          <Plus size={14} /> New Article
        </Link>
      </div>

      <div className="admin-card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["all", "published", "draft", "in_review", "scheduled", "archived"].map((st) => (
            <button
              key={st}
              type="button"
              className={statusFilter === st ? "gold-button" : "outline-button"}
              style={{ minHeight: 32, padding: "4px 12px", fontSize: 11, textTransform: "uppercase" }}
              onClick={() => { setStatusFilter(st); setPage(1); setSelectedIds([]); setLoading(true); }}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, minWidth: 260 }}>
          <Search size={14} color="#777" />
          <input
            className="admin-input"
            placeholder="Filter headlines, slugs, topics…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); setSelectedIds([]); setLoading(true); }}
          />
        </div>
      </div>

      {error && <p role="alert" className="admin-card">{error}</p>}
      {loading && <p role="status">Loading articles...</p>}
      {selectedIds.length > 0 && !loading && (
        <div
          className="admin-card"
          style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--gold-light)" }}
        >
          <strong style={{ fontSize: 12 }}>{selectedIds.length} selected:</strong>
          <button className="outline-button" disabled={busy} onClick={() => runBulk("publish")}>
            Publish
          </button>
          <button className="outline-button" disabled={busy} onClick={() => runBulk("draft")}>
            Move to Draft
          </button>
          <button className="outline-button" disabled={busy} onClick={() => runBulk("premium_on")}>
            Mark Premium
          </button>
          <button className="outline-button" disabled={busy} onClick={() => runBulk("archive")}>
            Archive
          </button>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {!loading && !error && rows.length === 0 && <tr><td colSpan={6}>No articles found. Try another search or create a new article.</td></tr>}
            {!loading && table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="admin-pagination" aria-label="Article pages">
        <button type="button" className="outline-button" disabled={page === 1 || loading} onClick={() => { setPage(page - 1); setLoading(true); setSelectedIds([]); }}>Previous</button>
        <span>Page {page} ? {rows.length} articles</span>
        <button type="button" className="outline-button" disabled={!hasMore || loading} onClick={() => { setPage(page + 1); setLoading(true); setSelectedIds([]); }}>Next</button>
      </div>
    </div>
  );
}
