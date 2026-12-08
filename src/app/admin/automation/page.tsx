"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, PauseCircle, PlayCircle, CheckCircle2, AlertTriangle } from "lucide-react";

type SourceRow = {
  id: number;
  name: string;
  slug: string;
  sourceType: string;
  permissionStatus: string;
  publishingMode: string;
  isEnabled: boolean;
  autoImportEnabled: boolean;
  autoPublishEnabled: boolean;
  fetchIntervalMinutes: number;
  consecutiveFailures: number;
  lastError: string | null;
  policyVerifiedAt: string | null;
  copyrightPolicyUrl: string | null;
};

type JobRow = {
  id: number;
  sourceId: number | null;
  jobType: string;
  status: string;
  startedAt: string;
  durationMs: number | null;
  discoveredCount: number;
  duplicateCount: number;
  blockedCount: number;
  errorMessage: string | null;
};

type ExceptionRow = {
  id: number;
  sourceId: number;
  headline: string;
  stage: string;
  errorCode: string | null;
  errorMessage: string | null;
  attempts: number;
  updatedAt: string;
};

type FlaggedArticle = {
  id: number;
  slug: string;
  title: string;
  status: string;
  kicker: string | null;
  imageCredit: string | null;
  complianceStatus: string;
};

type AutomationDashboardData = {
  overview: {
    countsByStage: Record<string, number>;
    todayAutoPublished: number;
    totalAutoPublished: number;
    enabledSources: number;
    totalSources: number;
  };
  sources: SourceRow[];
  jobs: JobRow[];
  exceptions: ExceptionRow[];
  heartbeats: Array<{ workerId: string; status: string; activeJobs: number; lastHeartbeatAt: string }>;
  settings: Record<string, unknown>;
  aiBudget: { enabled: boolean; provider: string; dailyUsed: number; dailyLimit: number };
  contentAudit: { flaggedArticles: FlaggedArticle[]; wireImportedCount: number };
};

export default function AdminAutomationPage() {
  const [data, setData] = useState<AutomationDashboardData | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch("/api/admin/automation", { cache: "no-store" });
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/automation", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function postAction(payload: Record<string, unknown>, successMsg?: string) {
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json.error || "Action failed.");
      } else {
        setNotice(successMsg || JSON.stringify(json.result || "Updated."));
        await reload();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className="admin-panel">
        <h1>Autonomous News Engine</h1>
        <p>Loading automation telemetry...</p>
      </div>
    );
  }

  const emergencyPaused = Boolean(data.settings.emergency_pause);
  const globalEnabled = Boolean(data.settings.global_automation_enabled);
  const autoPublishEnabled = Boolean(data.settings.global_auto_publish_enabled);
  const worker = data.heartbeats[0];

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="admin-panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Autonomous News Engine</h1>
          <p style={{ margin: "4px 0 0", opacity: 0.75, fontSize: 13 }}>
            Worker: {worker ? `${worker.workerId} (${worker.status})` : "No heartbeat yet"} · Sources: {data.overview.enabledSources}/{data.overview.totalSources} active · AI: {data.aiBudget.enabled ? `${data.aiBudget.provider} (${data.aiBudget.dailyUsed}/${data.aiBudget.dailyLimit})` : "Deterministic / Disabled"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={() => void postAction({ action: "update_setting", key: "global_automation_enabled", value: !globalEnabled }, `Global automation ${!globalEnabled ? "enabled" : "paused"}.`)}
          >
            {globalEnabled ? <PauseCircle size={15} /> : <PlayCircle size={15} />} {globalEnabled ? "Pause Automation" : "Enable Automation"}
          </button>
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={() => void postAction({ action: "update_setting", key: "global_auto_publish_enabled", value: !autoPublishEnabled }, `Auto-publish ${!autoPublishEnabled ? "enabled" : "paused"}.`)}
          >
            {autoPublishEnabled ? "Disable Auto-Publish" : "Enable Auto-Publish"}
          </button>
          <button
            className="btn-primary"
            disabled={busy}
            style={{ background: emergencyPaused ? "#15803d" : "#b91c1c" }}
            onClick={() => void postAction({ action: "update_setting", key: "emergency_pause", value: !emergencyPaused }, emergencyPaused ? "Emergency pause lifted." : "EMERGENCY PAUSE ACTIVATED.")}
          >
            <ShieldAlert size={15} /> {emergencyPaused ? "Resume From Emergency Pause" : "Emergency Pause"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="admin-panel" style={{ borderLeft: "4px solid #0ea5e9", fontSize: 13 }}>
          {notice}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        <div className="admin-panel">
          <div style={{ fontSize: 12, opacity: 0.7 }}>Published Today (Auto)</div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>{data.overview.todayAutoPublished}</div>
        </div>
        <div className="admin-panel">
          <div style={{ fontSize: 12, opacity: 0.7 }}>Total Auto-Published</div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>{data.overview.totalAutoPublished}</div>
        </div>
        <div className="admin-panel">
          <div style={{ fontSize: 12, opacity: 0.7 }}>Pending / Retrying</div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>{(data.overview.countsByStage.DISCOVERED ?? 0) + (data.overview.countsByStage.RETRY_PENDING ?? 0)}</div>
        </div>
        <div className="admin-panel">
          <div style={{ fontSize: 12, opacity: 0.7 }}>Duplicates Skipped</div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>{data.overview.countsByStage.DUPLICATE ?? 0}</div>
        </div>
        <div className="admin-panel">
          <div style={{ fontSize: 12, opacity: 0.7 }}>Quarantined / Blocked</div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>{(data.overview.countsByStage.QUARANTINED ?? 0) + (data.overview.countsByStage.BLOCKED ?? 0)}</div>
        </div>
      </div>

      <div className="admin-panel">
        <h2>Source Policy Registry &amp; Controls</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Permission</th>
                <th>Mode</th>
                <th>Interval</th>
                <th>Auto-Publish</th>
                <th>Health</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.sources.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.name}</strong>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>{s.sourceType}</div>
                  </td>
                  <td>{s.permissionStatus}</td>
                  <td><code>{s.publishingMode}</code></td>
                  <td>{s.fetchIntervalMinutes}m</td>
                  <td>{s.autoPublishEnabled ? <CheckCircle2 size={15} color="#16a34a" /> : "Off"}</td>
                  <td>{s.consecutiveFailures > 0 ? <span style={{ color: "#dc2626" }}>{s.consecutiveFailures} fails</span> : "Healthy"}</td>
                  <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button className="btn-secondary" disabled={busy} onClick={() => void postAction({ action: "update_source", id: s.id, isEnabled: !s.isEnabled })}>
                      {s.isEnabled ? "Disable" : "Enable"}
                    </button>
                    <button className="btn-secondary" disabled={busy} onClick={() => void postAction({ action: "test_source", sourceId: s.id })}>
                      Test
                    </button>
                    <button className="btn-primary" disabled={busy} onClick={() => void postAction({ action: "sync_source", sourceId: s.id })}>
                      <RefreshCw size={13} /> Sync Now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.exceptions.length > 0 && (
        <div className="admin-panel">
          <h2><AlertTriangle size={16} style={{ verticalAlign: "middle" }} /> Exceptions &amp; Quarantine ({data.exceptions.length})</h2>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Headline</th>
                <th>Stage</th>
                <th>Reason</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.exceptions.map((ex) => (
                <tr key={ex.id}>
                  <td>{ex.headline}</td>
                  <td><code>{ex.stage}</code></td>
                  <td style={{ fontSize: 12 }}>{ex.errorMessage || ex.errorCode}</td>
                  <td style={{ display: "flex", gap: 6 }}>
                    <button className="btn-secondary" disabled={busy} onClick={() => void postAction({ action: "retry_item", itemId: ex.id })}>Retry</button>
                    <button className="btn-secondary" disabled={busy} onClick={() => void postAction({ action: "reject_item", itemId: ex.id })}>Skip</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.contentAudit.flaggedArticles.length > 0 && (
        <div className="admin-panel">
          <h2>Existing Content Copyright Audit ({data.contentAudit.flaggedArticles.length} flagged)</h2>
          <p style={{ fontSize: 13, opacity: 0.8 }}>
            Historical articles referencing third-party commercial publishers (Mint, The Hindu, Economic Times, BBC) can be quarantined non-destructively.
          </p>
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={() =>
              void postAction(
                {
                  action: "quarantine_articles",
                  articleIds: data.contentAudit.flaggedArticles.filter((a) => a.status === "published").map((a) => a.id),
                },
                "Flagged published articles quarantined."
              )
            }
          >
            Quarantine Published Flagged Articles
          </button>
        </div>
      )}
    </div>
  );
}
