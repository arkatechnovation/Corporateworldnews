# Corporateworldnews — Autonomous News Engine Architecture

## Overview
The autonomous news engine operates as a PostgreSQL-coordinated, copyright-gated publishing pipeline alongside the Next.js App Router application. Core operation requires **zero paid AI or paid news API subscriptions**.

## Pipeline Stages
`DISCOVERED` → `FETCHING` → `PROCESSING` → `PUBLISHED` (or `DUPLICATE`, `QUARANTINED`, `BLOCKED`, `RETRY_PENDING`, `FAILED`, `SKIPPED`).

1. **Discovery (`src/lib/automation/worker.ts`)**: `syncSource()` polls enabled `news_sources` via `SourceConnector.discover()`, enforces `NEWS_INITIAL_LOOKBACK_HOURS` (default 24h, backfill disabled), canonicalizes URLs, checks duplicates, and inserts into `discovered_items`.
2. **Compliance Gate (`src/lib/automation/compliance.ts`)**: Fail-closed `evaluateSourceCompliance()` checks `permissionStatus`, `permissionExpiresAt`, `commercialUseStatus`, `fullContentStatus`, `modificationStatus`, `automatedAccessStatus`, `policyVerifiedAt`, and `attributionRequired`.
3. **Content extraction and normalization**. Eligible PIB releases require current policy evidence, a successful release fetch and item-specific rights. GDELT discovery metadata cannot establish independent factual evidence, so its reports are skipped. World Bank WDI uses a separate source, dataset and licence check. The data.gov.in connector has no approved resource configured.
4. **Categorization, Images & SEO**:
   - `categorizer.ts`: Deterministic keyword/ministry categorization mapped to existing `categories` and `tags`.
   - `images.ts`: Prioritizes verified licensed/owned media and falls back to deterministic in-house SVG cover graphics (`public/generated-covers/`), tracked in `image_licenses`.
   - `seo.ts`: Generates unique slugs, SEO titles, meta descriptions, canonical URLs, and Open Graph metadata.
5. **Quality Gate & Auto-Publishing (`quality.ts`, `publisher.ts`)**:
   - Validates TipTap schema, word count, extraction artifacts, unsafe HTML, PII patterns, mandatory attribution, and image rights.
   - Enforces hourly auto-publish quota (`NEWS_MAX_PUBLISH_PER_HOUR`) and emergency pause switches (`automation_settings`).
   - Publishes transactionally to `articles`, `article_tags`, `article_revisions`, `admin_audit_logs`, and invalidates Next.js cache tags & routes (`/`, `/latest`, `/${category}`, `/article/${slug}`, `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml`).

## Market Data Separation
`src/lib/open-data.ts` (`syncLiveMarketInstruments`) and `src/components/market-strip.tsx` remain completely independent from the news worker.
