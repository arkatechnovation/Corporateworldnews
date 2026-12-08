import { z } from "zod";

const boolEnv = (fallback: boolean) =>
  z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => {
      if (typeof v === "boolean") return v;
      if (typeof v === "string") {
        const norm = v.trim().toLowerCase();
        if (norm === "true" || norm === "1" || norm === "yes") return true;
        if (norm === "false" || norm === "0" || norm === "no") return false;
      }
      return v === undefined ? fallback : false;
    });

const intEnv = (fallback: number, min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).catch(fallback);

const envSchema = z.object({
  NEWS_AUTOMATION_ENABLED: boolEnv(true),
  NEWS_AUTO_PUBLISH_ENABLED: boolEnv(true),
  NEWS_WORKER_ENABLED: boolEnv(true),
  NEWS_WORKER_CONCURRENCY: intEnv(2, 1, 8),
  NEWS_MAX_CONCURRENT_FETCHES: intEnv(3, 1, 10),
  NEWS_MAX_ARTICLES_PER_RUN: intEnv(30, 1, 100),
  NEWS_MAX_PUBLISH_PER_HOUR: intEnv(30, 1, 200),
  NEWS_INITIAL_LOOKBACK_HOURS: intEnv(24, 1, 168),
  NEWS_INITIAL_BACKFILL_ENABLED: boolEnv(false),
  NEWS_MAX_RETRIES: intEnv(3, 0, 10),
  NEWS_JOB_TIMEOUT_MS: intEnv(120000, 5000, 600000),
  NEWS_REQUEST_TIMEOUT_MS: intEnv(20000, 2000, 60000),
  NEWS_POLICY_MONITOR_ENABLED: boolEnv(true),
  NEWS_REQUIRE_COPYRIGHT_VALIDATION: boolEnv(true),
  NEWS_REQUIRE_SOURCE_ATTRIBUTION: boolEnv(true),
  NEWS_REQUIRE_IMAGE_RIGHTS: boolEnv(true),
  NEWS_IMAGE_FALLBACK_ENABLED: boolEnv(true),

  NEWS_AI_ENABLED: boolEnv(false),
  NEWS_AI_PROVIDER: z
    .enum(["none", "deterministic", "openai_compatible", "local"])
    .catch("none"),
  NEWS_AI_API_KEY: z.string().optional().default(""),
  NEWS_AI_BASE_URL: z.string().optional().default(""),
  NEWS_AI_MODEL: z.string().optional().default(""),
  NEWS_AI_DAILY_REQUEST_LIMIT: intEnv(100, 0, 10000),
  NEWS_AI_MONTHLY_BUDGET: z.coerce.number().min(0).max(10000).catch(0),

  PIB_ENABLED: boolEnv(true),
  PIB_AUTO_PUBLISH: boolEnv(true),
  PIB_FETCH_INTERVAL_MINUTES: intEnv(10, 5, 1440),

  GDELT_ENABLED: boolEnv(true),
  GDELT_FETCH_INTERVAL_MINUTES: intEnv(15, 5, 1440),
  GDELT_MAX_RECORDS: intEnv(100, 10, 250),

  DATA_GOV_ENABLED: boolEnv(true),
  DATA_GOV_API_KEY: z.string().optional().default(""),
  DATA_GOV_FETCH_INTERVAL_MINUTES: intEnv(60, 15, 1440),

  RBI_ENABLED: boolEnv(false),
  SEBI_ENABLED: boolEnv(false),
  MINISTRY_FINANCE_ENABLED: boolEnv(false),
  MINISTRY_COMMERCE_ENABLED: boolEnv(false),

  CRON_SECRET: z.string().optional().default(""),
});

export type AutomationConfig = z.infer<typeof envSchema>;

let cachedConfig: AutomationConfig | null = null;

export function getAutomationConfig(refresh = false): AutomationConfig {
  if (cachedConfig && !refresh) return cachedConfig;
  const parsed = envSchema.parse(process.env);
  cachedConfig = parsed;
  return parsed;
}

export function validateAutomationEnv(): { ok: boolean; warnings: string[] } {
  const cfg = getAutomationConfig(true);
  const warnings: string[] = [];
  if (cfg.NEWS_AI_ENABLED && cfg.NEWS_AI_PROVIDER === "openai_compatible" && !cfg.NEWS_AI_API_KEY) {
    warnings.push("NEWS_AI_ENABLED=true with openai_compatible provider, but NEWS_AI_API_KEY is empty; falling back to deterministic mode.");
  }
  if (cfg.DATA_GOV_ENABLED && !cfg.DATA_GOV_API_KEY) {
    warnings.push("DATA_GOV_API_KEY is not set; data.gov.in resource imports are unavailable.");
  }
  return { ok: true, warnings };
}
