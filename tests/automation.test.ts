import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSourceCompliance } from "../src/lib/automation/compliance";
import { validateExternalUrl, sanitizeUntrustedHtml, redactSecrets } from "../src/lib/automation/security";
import { computeDeterministicDatasetAnalysis } from "../src/lib/automation/connectors/datagov";
import {
  extractPibArticleFromHtml,
  isPibEnglishFeedUrl,
  extractValidPibPrid,
  parsePibPostedOnTimestamp,
  isPibBusinessRelevant,
} from "../src/lib/automation/connectors/pib";
import { normalizeGdeltArticles } from "../src/lib/automation/connectors/gdelt";
import { evaluateArticleQuality } from "../src/lib/automation/quality";
import { canonicalizeUrl } from "../src/lib/automation/dedup";

const baseSource = {
  name: "Test Source",
  slug: "test-source",
  permissionStatus: "ALLOWED",
  permissionExpiresAt: null,
  commercialUseStatus: "ALLOWED",
  fullContentStatus: "ALLOWED",
  modificationStatus: "ALLOWED",
  automatedAccessStatus: "ALLOWED",
  cachingStatus: "ALLOWED",
  thirdPartyContentStatus: "PROHIBITED",
  attributionRequired: true,
  attributionTemplate: "Source: Test Source",
  sourceLinkStatus: "ALLOWED",
  publishingMode: "FULL_CONTENT",
  policyVerifiedAt: new Date(),
  policyContentHash: "fixture",
};

test("Copyright: unknown permission blocks full-content publishing", () => {
  const res = evaluateSourceCompliance({ ...baseSource, permissionStatus: "UNKNOWN" }, "FULL_CONTENT");
  assert.equal(res.allowed, false);
  assert.equal(res.effectiveMode, "QUARANTINED");
});

test("Copyright: prohibited permission blocks publishing", () => {
  const res = evaluateSourceCompliance({ ...baseSource, permissionStatus: "PROHIBITED" }, "FULL_CONTENT");
  assert.equal(res.allowed, false);
  assert.equal(res.effectiveMode, "BLOCKED");
});

test("Copyright: expired permission blocks publishing", () => {
  const res = evaluateSourceCompliance(
    { ...baseSource, permissionExpiresAt: new Date(Date.now() - 60_000) },
    "FULL_CONTENT"
  );
  assert.equal(res.allowed, false);
  assert.equal(res.effectiveMode, "BLOCKED");
});

test("Copyright: GDELT conditional permission blocks full-content republication", () => {
  const res = evaluateSourceCompliance(
    { ...baseSource, permissionStatus: "CONDITIONAL", fullContentStatus: "PROHIBITED" },
    "FULL_CONTENT"
  );
  assert.equal(res.allowed, false);
});

test("Copyright: unverified image rights block publishing", () => {
  const res = evaluateSourceCompliance(baseSource, "FULL_CONTENT", { hasVerifiedImageRights: false });
  assert.equal(res.allowed, false);
});

test("Security: SSRF protection rejects localhost, private IPs, metadata, and bad protocols", async () => {
  const badUrls = [
    "http://localhost:3000/api",
    "https://127.0.0.1/secret",
    "https://169.254.169.254/latest/meta-data/",
    "https://10.0.0.5/internal",
    "https://192.168.1.10/admin",
    "ftp://pib.gov.in/file.xml",
    "https://user:pass@pib.gov.in/",
  ];
  for (const u of badUrls) {
    const check = await validateExternalUrl(u, { skipDnsCheck: true });
    assert.equal(check.ok, false, `Expected ${u} to be rejected`);
  }
});

test("Security: HTML sanitization strips scripts, iframes, and event handlers", () => {
  const dirty = `<p onclick="alert(1)">Hello</p><script>steal()</script><iframe src="x"></iframe><a href="javascript:evil()">Link</a>`;
  const clean = sanitizeUntrustedHtml(dirty);
  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("<iframe"), false);
  assert.equal(clean.includes("onclick="), false);
  assert.equal(clean.includes("javascript:"), false);
});

test("Security: log redaction masks DB credentials and tokens", () => {
  const redacted = redactSecrets("postgres://user:supersecret@host/db Bearer tok12345 api_key=abc999");
  assert.equal(redacted.includes("supersecret"), false);
  assert.equal(redacted.includes("tok12345"), false);
  assert.equal(redacted.includes("abc999"), false);
});

test("Dataset: deterministic period-over-period & YoY calculations", () => {
  const analysis = computeDeterministicDatasetAnalysis([
    { period: "2022", value: 7.0 },
    { period: "2023", value: 7.6 },
    { period: "2024", value: 8.2 },
  ]);
  assert.ok(analysis);
  assert.equal(analysis.latestPeriod, "2024");
  assert.equal(analysis.latestValue, 8.2);
  assert.equal(analysis.periodDelta, 0.6);
  assert.equal(analysis.trendDirection, "upward");
});

test("PIB Extractor: extracts ministry, title, paragraphs, and strips nav/script", () => {
  const html = `
    <html><body>
      <nav>Home | About</nav>
      <div class="MinistryNameSubhead">Ministry of Finance</div>
      <h1 id="Titleh1">GST Collections Rise 12% Year-on-Year</h1>
      <div class="innner-page-main-about-us-content-right-part">
        <p>Gross GST revenue collected in the month reached a record level across manufacturing states.</p>
        <p>Domestic transaction collections grew steadily with improved compliance and digital invoicing.</p>
      </div>
      <script>console.log("bad")</script>
    </body></html>
  `;
  const extracted = extractPibArticleFromHtml(html, "Fallback", new Date("2026-12-01T00:00:00Z"));
  assert.equal(extracted.headline, "GST Collections Rise 12% Year-on-Year");
  assert.equal(extracted.issuingDepartment, "Ministry of Finance");
  assert.equal(extracted.paragraphs.length, 2);
});

test("GDELT Normalizer: filters non-English and omits third-party socialimage", () => {
  const items = normalizeGdeltArticles(
    [
      { url: "https://example.com/1", title: "India Manufacturing PMI Rises", language: "English", socialimage: "https://example.com/img.jpg" },
      { url: "https://example.com/2", title: "Noticia", language: "Spanish" },
    ],
    10
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].imageUrl, null);
});

test("Dedup: canonicalizeUrl strips UTM params but keeps PRID", () => {
  const u = canonicalizeUrl("https://pib.gov.in/PressReleasePage.aspx?PRID=12345&utm_source=rss&fbclid=xyz");
  assert.equal(u, "https://pib.gov.in/PressReleasePage.aspx?PRID=12345");
});

test("Quality Gate: blocks missing attribution and passes valid article", () => {
  const doc = {
    type: "doc" as const,
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "The Ministry of Finance announced new infrastructure capital expenditure guidelines for state governments to accelerate industrial corridors and logistics efficiency across key manufacturing hubs in India during the current fiscal quarter.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Officials confirmed that disbursements will be linked to milestone verification and transparent public reporting standards under the national infrastructure pipeline.",
          },
        ],
      },
    ],
  };

  const blocked = evaluateArticleQuality({
    title: "Finance Ministry Announces Infrastructure Capex Guidelines",
    summary: "New infrastructure capital expenditure guidelines announced for states.",
    contentBlocks: doc,
    publishingMode: "FULL_CONTENT",
    attributionText: null,
    imageUrl: "/generated-covers/test.svg",
    hasVerifiedImageRights: true,
    slug: "finance-ministry-capex-guidelines",
    publishedAt: new Date(),
  });
  assert.equal(blocked.passed, false);

  const passed = evaluateArticleQuality({
    title: "Finance Ministry Announces Infrastructure Capex Guidelines",
    summary: "New infrastructure capital expenditure guidelines announced for states.",
    contentBlocks: doc,
    publishingMode: "FULL_CONTENT",
    attributionText: "Source: Press Information Bureau (PIB), Government of India",
    imageUrl: "/generated-covers/test.svg",
    hasVerifiedImageRights: true,
    slug: "finance-ministry-capex-guidelines",
    publishedAt: new Date(),
  });
  assert.equal(passed.passed, true);
});

test("PIB Language & PRID: rejects missing reg/Hindi Lang=2 and invalid PRIDs", () => {
  assert.equal(isPibEnglishFeedUrl("https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3"), true);
  assert.equal(isPibEnglishFeedUrl("https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=48"), true);
  assert.equal(isPibEnglishFeedUrl("https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3&reg=3"), false);
  assert.equal(isPibEnglishFeedUrl("https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1"), false);

  assert.equal(extractValidPibPrid("https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2346691"), "2346691");
  assert.equal(extractValidPibPrid("https://pib.gov.in/PressReleaseIframePage.aspx?PRID=abc"), null);
  assert.equal(extractValidPibPrid("https://example.com/PressReleaseIframePage.aspx?PRID=2346691"), null);
});

test("PIB Timestamp & Business Relevance: parses Posted On IST and never fabricates missing dates", () => {
  const parsed = parsePibPostedOnTimestamp("Posted On: 07 DEC 2026 6:06PM by PIB Delhi");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2026-12-07T12:36:00.000Z");
  assert.equal(parsePibPostedOnTimestamp("No timestamp here"), null);

  assert.throws(() =>
    extractPibArticleFromHtml(
      `<html><body><div class="innner-page-main-about-us-content-right-part"><p>Some valid body text exceeding twenty five characters.</p></div></body></html>`,
      "No Date Title",
      null
    )
  );

  assert.equal(isPibBusinessRelevant("Raksha Mantri to grace CSR Conclave for corporate participation", ""), true);
  assert.equal(isPibBusinessRelevant("Local cultural festival inaugurated", "Folk dance event"), false);
});

test("Reporting modes require current evidence and known commercial rights", () => {
  for (const mode of ["ORIGINAL_REPORTING", "DATA_DRIVEN_ARTICLE"] as const) {
    const source = { ...baseSource, publishingMode: mode };
    assert.ok(evaluateSourceCompliance(source, mode).allowed);
    for (const invalid of [{ permissionStatus: "UNKNOWN" }, { commercialUseStatus: "UNKNOWN" },
      { policyContentHash: null }, { automatedAccessStatus: "EXPIRED" }]) {
      assert.equal(evaluateSourceCompliance({ ...source, ...invalid }, mode).allowed, false);
    }
  }
});
