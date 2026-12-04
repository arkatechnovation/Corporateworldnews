# Corporateworldnews — Project Analysis & Architecture Report

A full-stack business, markets, and corporate newsroom platform built with **Next.js (App Router)**, **PostgreSQL**, and **Drizzle ORM**, featuring a public editorial site, real-time market & RSS wire synchronization, and a 12-module Newsroom Admin Terminal.

> **Database Note:** Although the parent directory is named `nextjs website with  mongodb`, the application uses **PostgreSQL** with **Drizzle ORM** (not MongoDB).

---

## 1. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Runtime** | Next.js `16.4.6` (App Router, Turbopack), React `19.2.6`, TypeScript `5.9.3` |
| **Database & ORM** | PostgreSQL (`pg` `8.20.0`), Drizzle ORM (`0.45.2`), Drizzle Kit (`0.31.10`) |
| **Styling & UI** | Tailwind CSS v4 (`@tailwindcss/postcss` `4.1.17`), custom CSS, `lucide-react` (`1.86.0`) |
| **Rich Text Editor** | TipTap v3 (`@tiptap/react`, `starter-kit`, `link`, `image`, `placeholder`, `table`) |
| **Data Tables & Charts** | `@tanstack/react-table` (`9.3.1`), `lightweight-charts` (`5.3.0`) |
| **Authentication & Security** | `jose` (`6.2.19`) for HS256 JWT cookies, Node `crypto` (`scryptSync` + `timingSafeEqual`) |
| **Live Data & Feeds** | `yahoo-finance2` (`4.0.6`), `rss-parser` (`3.13.0`), `cheerio` (`1.1.2`) |
| **Validation & Tooling** | `zod` (`4.6.7`), `tsx`, `playwright`, ESLint `9` |

---

## 2. How the Project Works

### Public Editorial Platform (`src/app/(site)/`)
- **Server-Side Rendering & ISR:** Key pages such as the homepage (`/`) use Next.js Incremental Static Regeneration (`revalidate = 45`) backed by Drizzle queries in `src/lib/queries.ts`.
- **Reader Context:** `SiteLayout` wraps public routes in `ReaderProvider`, supporting reader authentication (`/api/reader/auth`), saved bookmarks (`/api/reader/bookmarks`), and edition switching (`India` / `Global`).
- **Public Routes:**
  - `/` — Editorial frontpage with market strip, live pulse bar, curated zones, and newsletter signup
  - `/[section]` — Dynamic category feeds
  - `/article/[slug]` — Full story view with view tracking and slug redirect support
  - `/author/[slug]` & `/company/[slug]` — Author profiles and company/ticker tag pages
  - `/live` & `/live/[slug]` — Live coverage blogs with pinned highlights
  - `/markets` — Markets hub with interactive charts (`/api/markets/chart`)
  - `/wire` & `/wire/[id]` — Open news wire releases
  - `/epaper` — Daily digital edition
  - `/search` & `/account` — Full-text search and reader account management
- **SEO & Syndication:** Dynamic `sitemap.xml` (`src/app/sitemap.ts`), Google News sitemap (`src/app/news-sitemap.xml/route.ts`), and RSS feed (`src/app/rss.xml/route.ts`).
- **On-Demand Cache Invalidation:** Admin mutations call `invalidateNewsroomCache()` (`src/lib/cache.ts`) using `revalidateTag` and `revalidatePath` to reflect updates immediately on the public site.

### Automated Background Feed Sync
- `src/instrumentation.ts` registers `startFeedUpdates()` (`src/lib/feed-scheduler.ts`) on Node.js runtime startup.
- Every **60 seconds**, `ensureFreshOpenData()` (`src/lib/open-data.ts`) runs to:
  - Fetch live quotes and 35-day chart data via `yahoo-finance2` for benchmarks (`NIFTY50`, `SENSEX`, `BANKNIFTY`, `SP500`, `FTSE100`, `NIKKEI225`, `HANGSENG`), currencies, commodities, and movers (respecting `manualOverride` flags).
  - Parse external RSS feeds via `rss-parser` into `news_wire_items`.

### Authentication & Role-Based Access Control (RBAC)
- **Middleware Protection (`src/middleware.ts`):** Intercepts all `/admin/:path*` and `/api/admin/:path*` requests (except `/admin/login` and `/api/admin/auth`), verifying the `STAFF_COOKIE` JWT via `jose`.
- **Staff Roles (`src/lib/auth.ts`):** Supports `reporter`, `market_ops`, `editor`, `managing_editor`, and `super_admin` with role-based permission helpers.
- **Reader Auth:** Separate `READER_COOKIE` JWT session flow for public readers.

### Database Schema (`src/db/schema.ts`)
21 PostgreSQL tables managed via Drizzle ORM:
- **Editorial & Taxonomy:** `articles`, `article_tags`, `article_revisions`, `article_locks`, `slug_redirects`, `categories`, `tags`, `authors`, `media_assets`
- **Frontpage & Live Ops:** `homepage_slots`, `breaking_alerts`, `live_blogs`, `live_blog_entries`, `epaper_editions`
- **Markets & Wire:** `market_instruments`, `macro_indicators`, `news_wire_items`
- **Audience, CMS & Governance:** `static_pages`, `newsletter_subscribers`, `contact_messages`, `readers`, `reader_bookmarks`, `staff_users`, `admin_audit_logs`

---

## 3. Completed Admin Portal Modules (`/admin`)

The Newsroom Terminal (`src/components/admin/admin-shell.tsx`) includes a global `Cmd/Ctrl + K` command palette and 12 completed operational modules:

| Module | Route | API Endpoint(s) | Capabilities |
| :--- | :--- | :--- | :--- |
| **Command Desk** | `/admin` | `/api/admin/overview`, `/api/admin/breaking` | Real-time operational metrics, recent articles, recent audit logs, and quick Breaking News publisher. |
| **Articles & Studio** | `/admin/articles`, `/admin/articles/new`, `/admin/articles/[id]` | `/api/admin/articles`, `/api/admin/articles/[id]`, `/api/admin/articles/bulk` | TanStack Table with search/status filters and bulk actions; TipTap v3 rich-text studio with headings, links, images, tables, SEO fields, edition targeting, revision history, and edit locks. |
| **Breaking Desk** | `/admin/breaking` | `/api/admin/breaking` | Create, toggle active state, set TTL expiration, and delete live ticker alerts. |
| **Open News Wire** | `/admin/wire` | `/api/admin/wire` | Trigger manual RSS syncs, filter by source, import wire items as Article Studio drafts, or push directly to Breaking News. |
| **Live Blogs** | `/admin/live` | `/api/admin/live` | Create live coverage streams, post minute-by-minute updates with author attribution, and pin highlights. |
| **Frontpage Slots** | `/admin/frontpage` | `/api/admin/frontpage` | Curate 16 homepage layout zones (`hero_lead`, `hero_spotlight`, `corporate_feature`, `latest_main`, `most_read`, `opinion_grid`, `premium_carousel`, etc.) separately for `india` and `global` editions. |
| **Markets Terminal** | `/admin/markets` | `/api/admin/markets`, `/api/admin/markets/sync` | Manage indices, currencies, commodities, gainers, losers, and active stocks; toggle manual overrides vs. automatic Yahoo Finance sync. |
| **Media Library** | `/admin/media` | `/api/admin/media` | Upload image files or register external URLs with alt text and photo credits, with one-click URL copy. |
| **Authors & Tags** | `/admin/taxonomy` | `/api/admin/taxonomy` | Manage authors, editorial categories, and topic/company tags (including stock ticker symbols and exchanges). |
| **ePaper Builder** | `/admin/epaper` | `/api/admin/epaper` | Assemble daily regional digital editions (`india` / `global`) with volume labels, lead/featured articles, market summaries, and editor's notes. |
| **Pages & Audience** | `/admin/audience` | `/api/admin/audience` | Manage newsletter subscribers (with export), contact form messages, and static CMS pages. |
| **Audit Log** | `/admin/audit` | `/api/admin/audience` | Chronological IST log of staff logins, article publishes, frontpage edits, and market updates. |

---

## 4. Project Structure

```text
src/
├── app/
│   ├── (site)/              # Public newsroom pages (home, article, markets, live, wire, epaper, search, account)
│   ├── admin/               # Newsroom Terminal UI (12 modules + login)
│   ├── api/
│   │   ├── admin/           # Protected admin API routes
│   │   ├── reader/          # Reader auth & bookmarks
│   │   └── ...              # Health, search, pulse, markets chart, live, newsletter, contact
│   ├── news-sitemap.xml/    # Google News XML sitemap
│   ├── rss.xml/             # RSS feed
│   └── sitemap.ts           # Standard XML sitemap
├── components/
│   ├── admin/               # AdminShell, ArticleStudio, TiptapArticleEditor
│   └── ...                  # Public editorial & market UI components
├── db/
│   ├── index.ts             # PostgreSQL pool & Drizzle instance
│   ├── schema.ts            # 21-table Drizzle schema
│   ├── seed.ts              # Database seeding script
│   └── sync-open-data.ts    # CLI open-data sync script
├── lib/                     # Auth, JWT, cache invalidation, queries, open-data sync, feed scheduler
├── instrumentation.ts       # Starts background 60s market & RSS sync on server boot
└── middleware.ts            # Protects /admin/* and /api/admin/* routes
```

---

## 5. Available Scripts

```bash
# Development server
npm run dev

# Production build & start
npm run build
npm run start

# Type-checking & linting
npm run typecheck
npm run lint

# Database schema push, seed & manual data sync
npm run db:push
npm run db:seed
npm run db:sync
```

### Environment Variables
- `DATABASE_URL` — PostgreSQL connection string (defaults to `postgresql://postgres:postgres@127.0.0.1:5432/corporateworldnews_db`)
- `AUTH_SECRET` — Secret key for signing staff and reader JWT session cookies
