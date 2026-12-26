"use client";

import { useEffect, useState } from "react";
import { Plus, RefreshCw, Save } from "lucide-react";

type InstrumentRow = {
  id: number;
  symbol: string;
  name: string;
  group: string;
  price: string;
  changePct: string;
  changeAbs: string | null;
  isUp: boolean;
  manualOverride: boolean;
  displayOrder: number;
};

const GROUP_ORDER: Record<string, number> = {
  index: 1,
  currency: 2,
  commodity: 3,
  gainer: 4,
  loser: 5,
  active: 6,
};

function sortInstruments(list: InstrumentRow[]) {
  return [...list].sort(
    (a, b) =>
      (GROUP_ORDER[a.group] ?? 99) - (GROUP_ORDER[b.group] ?? 99) ||
      a.displayOrder - b.displayOrder
  );
}

export default function AdminMarketsPage() {
  const [rows, setRows] = useState<InstrumentRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [newRow, setNewRow] = useState({
    symbol: "",
    name: "",
    group: "index",
    price: "",
    changePct: "",
    isUp: true,
  });

  async function load() {
    const res = await fetch("/api/admin/markets", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRows(sortInstruments(data.instruments || []));
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/markets", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setRows(sortInstruments(data.instruments || []));
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  function updateRow(id: number, patch: Partial<InstrumentRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  async function syncLiveFeeds() {
    setSyncing(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/markets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: false }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(
          `Synced ${data.markets.updated} live quotes (Yahoo Finance) and ${data.macro.updated} macro/FX indicators (World Bank & ECB)!`
        );
        await load();
      }
    } finally {
      setSyncing(false);
    }
  }

  async function saveAll() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/markets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      if (res.ok) {
        setMessage("All market instruments updated & pushed live to Market Pulse + /markets!");
      }
    } finally {
      setSaving(false);
    }
  }

  async function addInstrument(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/markets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newRow),
    });
    if (res.ok) {
      setNewRow({ symbol: "", name: "", group: "index", price: "", changePct: "", isUp: true });
      await load();
    }
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">MARKETS</span>
          <h1>Market Data</h1>
          <p>Update stock indices, company prices, currencies, and commodities. Saved changes appear on the website.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="outline-button" onClick={syncLiveFeeds} disabled={syncing}>
            <RefreshCw size={14} /> {syncing ? "Syncing Live Quotes…" : "Sync Live Yahoo & ECB Data"}
          </button>
          <button className="gold-button" onClick={saveAll} disabled={saving}>
            <Save size={14} /> {saving ? "Pushing live…" : "Save All Changes"}
          </button>
        </div>
      </div>

      {message && (
        <div className="admin-card" style={{ background: "var(--gold-light)", borderColor: "var(--gold)" }}>
          <strong>{message}</strong>
        </div>
      )}

      <div className="admin-table-wrap" style={{ marginBottom: 20 }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Group</th>
              <th>Symbol</th>
              <th>Display Name</th>
              <th>Price</th>
              <th>Change %</th>
              <th>Direction</th>
              <th>Order</th>
              <th>Lock Override</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="format-badge">{r.group.toUpperCase()}</span>
                </td>
                <td>
                  <code>{r.symbol}</code>
                </td>
                <td>
                  <input
                    className="admin-input"
                    value={r.name}
                    onChange={(e) => updateRow(r.id, { name: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className="admin-input"
                    value={r.price}
                    onChange={(e) => updateRow(r.id, { price: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className="admin-input"
                    value={r.changePct}
                    onChange={(e) => updateRow(r.id, { changePct: e.target.value })}
                  />
                </td>
                <td>
                  <select
                    className="admin-select"
                    value={r.isUp ? "up" : "down"}
                    onChange={(e) => updateRow(r.id, { isUp: e.target.value === "up" })}
                  >
                    <option value="up">Gain (+)</option>
                    <option value="down">Loss (-)</option>
                  </select>
                </td>
                <td style={{ width: 80 }}>
                  <input
                    className="admin-input"
                    type="number"
                    value={r.displayOrder}
                    onChange={(e) => updateRow(r.id, { displayOrder: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={r.manualOverride}
                    onChange={(e) => updateRow(r.id, { manualOverride: e.target.checked })}
                    aria-label={`Lock ${r.symbol}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="admin-card">
        <h2>Add Instrument</h2>
        <form
          onSubmit={addInstrument}
          style={{ display: "grid", gridTemplateColumns: "var(--admin-market-columns, 140px 1fr 140px 140px 120px 110px auto)", gap: 8 }}
        >
          <input
            className="admin-input"
            required
            placeholder="SYMBOL"
            value={newRow.symbol}
            onChange={(e) => setNewRow({ ...newRow, symbol: e.target.value })}
          />
          <input
            className="admin-input"
            required
            placeholder="Display name"
            value={newRow.name}
            onChange={(e) => setNewRow({ ...newRow, name: e.target.value })}
          />
          <select
            className="admin-select"
            value={newRow.group}
            onChange={(e) => setNewRow({ ...newRow, group: e.target.value })}
          >
            <option value="index">Index</option>
            <option value="gainer">Gainer</option>
            <option value="loser">Loser</option>
            <option value="active">Most Active</option>
            <option value="commodity">Commodity</option>
            <option value="currency">Currency</option>
          </select>
          <input
            className="admin-input"
            required
            placeholder="Price (e.g. 25,400)"
            value={newRow.price}
            onChange={(e) => setNewRow({ ...newRow, price: e.target.value })}
          />
          <input
            className="admin-input"
            required
            placeholder="+1.25%"
            value={newRow.changePct}
            onChange={(e) => setNewRow({ ...newRow, changePct: e.target.value })}
          />
          <select
            className="admin-select"
            value={newRow.isUp ? "up" : "down"}
            onChange={(e) => setNewRow({ ...newRow, isUp: e.target.value === "up" })}
          >
            <option value="up">Gain</option>
            <option value="down">Loss</option>
          </select>
          <button className="outline-button" type="submit">
            <Plus size={14} /> Add
          </button>
        </form>
      </div>
    </div>
  );
}
