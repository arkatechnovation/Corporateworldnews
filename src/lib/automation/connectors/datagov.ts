import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, governmentDatasets, datasetObservations } from "@/db";
import { getAutomationConfig } from "../config";
import type { SourcePolicyRecord } from "../compliance";
import { safeFetch } from "../security";
import type { DiscoveredCandidate, FetchedContent } from "../types";
import type { ConnectivityResult, SourceConnector } from "./base";

export interface DatasetMetricSeries {
  datasetSlug: string;
  datasetName: string;
  department: string;
  datasetUrl: string;
  licenseName: string;
  licenseUrl: string;
  metricKey: string;
  metricLabel: string;
  unit: string;
  points: Array<{ period: string; value: number }>;
}

export interface DeterministicDatasetAnalysis {
  latestPeriod: string;
  latestValue: number;
  previousPeriod: string | null;
  previousValue: number | null;
  periodDelta: number | null;
  periodPctChange: number | null;
  yoyPeriod: string | null;
  yoyValue: number | null;
  yoyDelta: number | null;
  yoyPctChange: number | null;
  minValue: number;
  maxValue: number;
  meanValue: number;
  trendDirection: "upward" | "downward" | "stable";
}

export function computeDeterministicDatasetAnalysis(
  points: Array<{ period: string; value: number }>
): DeterministicDatasetAnalysis | null {
  if (points.length < 2 || points.some(p => !Number.isFinite(p.value)) || new Set(points.map(p => p.period)).size !== points.length) return null;
  const sorted = [...points].sort((a, b) => a.period.localeCompare(b.period));
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;

  // Attempt YoY match (e.g. "2024" vs "2023" or "2025-03" vs "2024-03")
  let yoy: { period: string; value: number } | null = null;
  const yearMatch = latest.period.match(/^(\d{4})(.*)$/);
  if (yearMatch) {
    const prevYearPeriod = `${Number(yearMatch[1]) - 1}${yearMatch[2]}`;
    yoy = sorted.find((p) => p.period === prevYearPeriod) ?? null;
  }


  const round2 = (n: number) => Number(n.toFixed(2));
  const periodDelta = prev ? round2(latest.value - prev.value) : null;
  const periodPctChange =
    prev && prev.value !== 0 ? round2(((latest.value - prev.value) / Math.abs(prev.value)) * 100) : null;
  const yoyDelta = yoy ? round2(latest.value - yoy.value) : null;
  const yoyPctChange =
    yoy && yoy.value !== 0 ? round2(((latest.value - yoy.value) / Math.abs(yoy.value)) * 100) : null;

  const vals = sorted.map((p) => p.value);
  const minValue = round2(Math.min(...vals));
  const maxValue = round2(Math.max(...vals));
  const meanValue = round2(vals.reduce((a, b) => a + b, 0) / vals.length);
  const trendDirection: "upward" | "downward" | "stable" =
    periodDelta === null || Math.abs(periodDelta) < 0.05
      ? "stable"
      : periodDelta > 0
        ? "upward"
        : "downward";

  return {
    latestPeriod: latest.period,
    latestValue: round2(latest.value),
    previousPeriod: prev?.period ?? null,
    previousValue: prev ? round2(prev.value) : null,
    periodDelta,
    periodPctChange,
    yoyPeriod: yoy?.period ?? null,
    yoyValue: yoy ? round2(yoy.value) : null,
    yoyDelta,
    yoyPctChange,
    minValue,
    maxValue,
    meanValue,
    trendDirection,
  };
}

export function buildDatasetReportContent(
  series: DatasetMetricSeries,
  analysis: DeterministicDatasetAnalysis
): FetchedContent {
  const headline = `${series.metricLabel} stands at ${analysis.latestValue}${series.unit} in ${analysis.latestPeriod}`;
  const changePhrase =
    analysis.periodDelta !== null && analysis.previousPeriod
      ? `compared with ${analysis.previousValue}${series.unit} in ${analysis.previousPeriod} (a ${analysis.periodDelta >= 0 ? "+" : ""}${analysis.periodDelta} percentage point change${analysis.periodPctChange !== null ? `, or ${analysis.periodPctChange >= 0 ? "+" : ""}${analysis.periodPctChange}%` : ""})`
      : "based on the latest verified dataset release";

  const p1 = `Official open-data records from ${series.department} show ${series.metricLabel} at ${analysis.latestValue}${series.unit} for ${analysis.latestPeriod}, ${changePhrase}.`;
  const p2 = `Across the observed historical window (${series.points.length} periods), the indicator has ranged between ${analysis.minValue}${series.unit} and ${analysis.maxValue}${series.unit}, with a period average of ${analysis.meanValue}${series.unit} and a ${analysis.trendDirection} near-term trajectory.`;
  const p3 =
    analysis.yoyDelta !== null && analysis.yoyPeriod && analysis.yoyPeriod !== analysis.previousPeriod
      ? `On a year-over-year basis against ${analysis.yoyPeriod} (${analysis.yoyValue}${series.unit}), the series moved by ${analysis.yoyDelta >= 0 ? "+" : ""}${analysis.yoyDelta}${series.unit}.`
      : `All figures are derived deterministically from the published dataset without AI interpolation.`;
  const p4 = `Dataset: ${series.datasetName}. Licence: ${series.licenseName} (${series.licenseUrl}).`;

  const tableRows = [...series.points]
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, 8)
    .map((pt) => [pt.period, `${pt.value.toFixed(2)}${series.unit}`]);

  return {
    headline,
    subheadline: `${series.department} · Open Data Statistical Report`,
    paragraphs: [p1, p2, p3, p4],
    tables: [
      {
        headers: ["Period", `${series.metricLabel} (${series.unit})`],
        rows: tableRows,
      },
    ],
    publishedAt: new Date(),
    issuingDepartment: series.department,
    authorName: "Corporateworldnews Data Desk",
    references: [series.datasetUrl, series.licenseUrl],
  };
}

const WORLD_BANK_INDIA_SERIES = [
  { key: "NY.GDP.MKTP.KD.ZG", label: "India Real GDP Growth Rate", unit: "%" },
];

export const datagovConnector: SourceConnector = {
  sourceType: "datagov_api",

  validateConfig(_source: SourcePolicyRecord) {
    return { ok: true, errors: [] };
  },

  async testConnectivity(source: SourcePolicyRecord): Promise<ConnectivityResult> {
    const start = Date.now();
    const cfg = getAutomationConfig();
    if (cfg.DATA_GOV_API_KEY) {
      const res = await safeFetch(
        `https://api.data.gov.in/lists?api-key=${encodeURIComponent(cfg.DATA_GOV_API_KEY)}&format=json&limit=1`,
        { timeoutMs: source.requestTimeoutMs || 20_000, maxBytes: 512 * 1024, allowedDomains: ["api.data.gov.in"] }
      );
      if (res.ok) {
        return { ok: true, status: res.status, latencyMs: Date.now() - start, message: "data.gov.in API reachable" };
      }
    }
    return { ok: false, latencyMs: Date.now() - start, message: "No accessible licensed data.gov.in resource configured." };
  },
  async discover() { return []; },
  async fetchContent() { throw new Error("No verified data.gov.in dataset configured."); },
};

export const worldBankConnector: SourceConnector = {
  sourceType: "worldbank_api",
  validateConfig(source) { return { ok: source.slug === "world-bank-wdi", errors: [] }; },
  async testConnectivity(source) {
    const start = Date.now();
    const wb = await safeFetch(
      "https://api.worldbank.org/v2/country/IND/indicator/NY.GDP.MKTP.KD.ZG?format=json&per_page=5",
      { timeoutMs: source.requestTimeoutMs || 20_000, maxBytes: 512 * 1024, allowedDomains: ["api.worldbank.org"] }
    );
    return {
      ok: wb.ok,
      status: wb.ok ? wb.status : wb.status,
      latencyMs: Date.now() - start,
      message: wb.ok ? "Open macro dataset API reachable (World Bank fallback)" : wb.reason,
    };
  },

  async discover(source: SourcePolicyRecord, maxItems: number): Promise<DiscoveredCandidate[]> {
    if (source.slug !== "world-bank-wdi") throw new Error("World Bank source identity is required.");
    const policy = await safeFetch("https://api.worldbank.org/v2/sources/2/series/NY.GDP.MKTP.KD.ZG/metadata?format=json", {
      timeoutMs: source.requestTimeoutMs, maxBytes: 512 * 1024, allowedDomains: ["api.worldbank.org"],
    });
    if (!policy.ok) throw new Error("Dataset licence check unavailable.");
    const metadata = JSON.parse(policy.body).source?.[0]?.concept?.[0]?.variable?.[0];
    if (metadata?.id !== "NY.GDP.MKTP.KD.ZG" ||
        !metadata.metatype?.some((field: { id: string; value: string }) => field.id === "License_Type" && field.value === "CC BY-4.0"))
      throw new Error("Dataset licence restriction.");
    const candidates: DiscoveredCandidate[] = [];
    const [datasetRow] = await db
      .select()
      .from(governmentDatasets)
      .where(eq(governmentDatasets.slug, "india-macro-indicators"))
      .limit(1);

    if (!datasetRow?.isEnabled || datasetRow.sourceId !== source.id) return [];
    for (const spec of WORLD_BANK_INDIA_SERIES.slice(0, maxItems)) {
      const url = `https://api.worldbank.org/v2/country/IND/indicator/${spec.key}?format=json&per_page=10`;
      const res = await safeFetch(url, {
        timeoutMs: source.requestTimeoutMs || 20_000,
        maxBytes: 512 * 1024,
        allowedDomains: ["api.worldbank.org"],
      });
      if (!res.ok) throw new Error(res.reason);

      try {
        const json = JSON.parse(res.body) as [unknown, Array<{ date: string; value: number | null }>];
        const points = Array.isArray(json?.[1])
          ? json[1]
              .filter((d) => /^\d{4}$/.test(d.date) && typeof d.value === "number" && Number.isFinite(d.value))
              .map((d) => ({ period: d.date, value: Number((d.value as number).toFixed(2)) }))
              .sort((a, b) => a.period.localeCompare(b.period))
          : [];
        if (points.length < 2) continue;

        const latest = points[points.length - 1];
        const hash = crypto.createHash("sha256").update(JSON.stringify(points)).digest("hex");

        // Store observations idempotently; do not generate news if dataset is unchanged
        if (datasetRow) {
          for (const pt of points) {
            await db
              .insert(datasetObservations)
              .values({
                datasetId: datasetRow.id,
                period: pt.period,
                metricKey: spec.key,
                metricLabel: spec.label,
                numericValue: pt.value,
                unit: spec.unit,
              })
              .onConflictDoUpdate({ target: [datasetObservations.datasetId, datasetObservations.period, datasetObservations.metricKey], set: { numericValue: pt.value } });
          }
        }

        const series: DatasetMetricSeries = {
          datasetSlug: "india-macro-indicators",
          datasetName: "India Macroeconomic Indicators",
          department: "World Bank, World Development Indicators (national statistics, OECD and World Bank estimates)",
          datasetUrl: `https://data.worldbank.org/indicator/${spec.key}?locations=IN`,
          licenseName: "CC BY 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
          metricKey: spec.key,
          metricLabel: spec.label,
          unit: spec.unit,
          points,
        };
        const analysis = computeDeterministicDatasetAnalysis(points);
        if (!analysis) continue;

        candidates.push({
          externalId: `worldbank:${spec.key}:${latest.period}:${hash.slice(0, 12)}`,
          canonicalUrl: `${series.datasetUrl}&date=${latest.period}`,
          headline: `${spec.label} stands at ${analysis.latestValue}${spec.unit} in ${analysis.latestPeriod}`,
          summary: `Deterministic economic report for ${spec.label} (${analysis.latestPeriod}).`,
          publishedAt: new Date(),
          language: "en",
          categoryHint: "economy",
          rawPayload: { series, analysis, dataHash: hash },
        });
      } catch {
        // skip malformed dataset response
      }
    }

    return candidates;
  },

  async fetchContent(_source: SourcePolicyRecord, candidate: DiscoveredCandidate): Promise<FetchedContent> {
    const payload = candidate.rawPayload as {
      series?: DatasetMetricSeries;
      analysis?: DeterministicDatasetAnalysis;
    } | null;

    const series = payload?.series;
    if (!series || _source.slug !== "world-bank-wdi" || series.metricKey !== "NY.GDP.MKTP.KD.ZG" ||
        series.datasetUrl !== "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG?locations=IN" ||
        series.licenseUrl !== "https://creativecommons.org/licenses/by/4.0/") throw new Error("Unverified dataset permission.");
    const analysis = computeDeterministicDatasetAnalysis(series.points);
    if (!analysis) throw new Error("Insufficient dataset observations.");
    return { ...buildDatasetReportContent(series, analysis), rightsEvidence: series.datasetUrl };
  },
};
