# News Source Policies & Compliance Registry

All sources are governed by `news_sources` in PostgreSQL and evaluated fail-closed by `src/lib/automation/compliance.ts`.
`evaluateSourceCompliance()` requires `policyVerifiedAt` and `policyContentHash` within 7 days, plus explicit `ALLOWED` status for `automatedAccessStatus`, `commercialUseStatus`, and `cachingStatus`.

| Source | Slug | Permission | Publishing Mode | Auto-Publish | Policy & Verification Status |
| --- | --- | --- | --- | --- | --- |
| **Press Information Bureau (PIB)** | `pib-india` | `ALLOWED` | `FULL_CONTENT_UNMODIFIED` | **Yes** | Primary RSS: `https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3` (HTTP 200, English). Policy verified live at `https://www.pib.gov.in/ContentPage.aspx?lang=1&menuid=630&reg=3` (hash `b35f8623d8bb...`). Unmodified reproduction only (`modificationStatus = PROHIBITED`); third-party content & images excluded. |
| **World Bank WDI** | `world-bank-wdi` | `ALLOWED` | `DATA_DRIVEN_ARTICLE` | **Yes** | Verified CC BY 4.0 via `https://api.worldbank.org/v2/sources/2/series/NY.GDP.MKTP.KD.ZG/metadata?format=json`. Live data verified. |
| **The GDELT Project** | `gdelt-doc` | `UNKNOWN` (retired bootstrap) | `ORIGINAL_REPORTING` | No | `https://gdeltproject.org/about.html#termsofuse` — requires verified policy snapshot before enabling auto-publish. |
| **data.gov.in** | `data-gov-in` | `UNKNOWN` (retired bootstrap) | `DATA_DRIVEN_ARTICLE` | No | Requires `DATA_GOV_API_KEY` and resource-specific dataset grant. |
| **Reserve Bank of India (RBI)** | `rbi-official` | `UNKNOWN` | `LINK_ONLY` | No | Restricted until Disclaimer terms are verified. |
| **SEBI** | `sebi-official` | `PROHIBITED` | `LINK_ONLY` | No | `https://www.sebi.gov.in/website-policy.html` requires prior permission. |
| **Ministry of Finance (DEA)** | `ministry-of-finance` | `UNKNOWN` | `LINK_ONLY` | No | Restricted; prefer PIB. |
| **Ministry of Commerce** | `ministry-of-commerce` | `UNKNOWN` | `LINK_ONLY` | No | Copyright PDF returned HTTP 404; prefer PIB. |
| **Corporate IR** | `corporate-ir` | `UNKNOWN` | `LINK_ONLY` | No | Disabled until per-issuer rights are verified. |
| **Mint / The Hindu / BBC** | `mint-rss`, `the-hindu-rss`, `bbc-rss` | `PROHIBITED` | `LINK_ONLY` | No | Full-content scraping disabled in `src/lib/wire-content.ts`. |
