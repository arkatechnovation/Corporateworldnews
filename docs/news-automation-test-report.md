# Autonomous News Engine — Test Report

Date: 2026-12-07 (Updated with Live PIB English RSS Verification)

## 1. Static & Build Checks
- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 errors).
- `npm run lint` (`eslint .`): **PASS** (0 errors; 2 pre-existing hook warnings in `src/components/admin/article-studio.tsx`).
- `npm run build` (`next build`): **PASS**.

## 2. Unit & Security Tests (`npx tsx --test tests/automation.test.ts`)
- **PASS (16/16 tests)**:
  - Copyright compliance (unknown, prohibited, expired, conditional, unverified image rights, current policy evidence).
  - SSRF protection, HTML sanitization, secret redaction.
  - Deterministic dataset period-over-period & YoY calculations.
  - PIB language/redirect validation (`Lang=1` + `reg`), PRID validation, IST `Posted On:` timestamp parsing, refusal to fabricate missing timestamps, business relevance filtering, and HTML extraction.
  - GDELT normalization, URL canonicalization, and quality gate enforcement.

## 3. Live PIB English Pipeline Verification
- **Primary RSS (`https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3`)**: HTTP 200 (`4889` bytes, `106ms`).
- **Policy Page (`https://www.pib.gov.in/ContentPage.aspx?lang=1&menuid=630&reg=3`)**: HTTP 200 (SHA-256 `b35f8623d8bb449f585b1d71033224db5abac250334215b27292217ca3e8d17e`).
- **Discovery & Extraction**: 9 business-relevant English items discovered; sample `pib:2346691` extracted with `Ministry of Defence`, `2026-12-07T12:36:00.000Z`, 3 paragraphs, `qualityScore: 100`, `FULL_CONTENT_UNMODIFIED`.

## 4. End-to-End Acceptance Test (`tests/e2e-publish.ts`)
- Requires a disposable local `*_test` PostgreSQL database (`127.0.0.1:5432` not running on this Windows host).
