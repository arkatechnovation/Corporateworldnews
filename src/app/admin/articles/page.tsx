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

  const loadArticles = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());
    const res = await fetch(`/api/admin/articles?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRows(data.articles || []);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    let active = true;
    async function init() {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/admin/articles?${params.toString()}`, { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setRows(data.articles || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [search, statusFilter]);

  const quickToggle = useCallback(
    async (id: number, patch: Record<string, unknown>) => {
      await fetch(`/api/admin/articles/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      await loadArticles();
    },
    [loadArticles]
  );

  async function runBulk(action: string) {
    if (!selectedIds.length) return;
    setBusy(true);
    try {
      await fetch("/api/admin/articles/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      setSelectedIds([]);
      await loadArticles();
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
            const nextStatus = r.status === "published" ? "draft" : "published";
            return (
              <button
                type="button"
                className={`status-pill ${r.status}`}
                onClick={() => void quickToggle(r.id, { status: nextStatus })}
                title="Click to toggle Published / Draft"
              >
                {r.status}
              </button>
            );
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
          <span className="eyebrow">EDITORIAL REPOSITORY</span>
          <h1>Articles Manager</h1>
          <p>Inline-toggle status or tier, bulk publish, or open any story in the Tiptap Block Studio.</p>
        </div>
        <Link href="/admin/articles/new" className="gold-button">
          <Plus size={14} /> New Story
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
              onClick={() => setStatusFilter(st)}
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
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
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
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
