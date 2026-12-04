import { storyHref } from "@/lib/utils";
import Link from "next/link";
import { ArrowUpRight, Sparkles, Quote } from "lucide-react";
import type { PublicArticle, PublicMarketInstrument } from "@/lib/types";
import { ArticleCard, ArticleMeta, CategoryLabel, HeadlineList } from "@/components/article-card";
import { SectionHeading } from "@/components/section-heading";
import { MarketPanel } from "@/components/market-panel";
import { StoryCarousel } from "@/components/story-carousel";

export type HomeSlots = {
  heroLead: PublicArticle;
  heroSpotlight: PublicArticle[];
  heroPerspective: PublicArticle;
  corporateFeature: PublicArticle;
  corporateMid: PublicArticle[];
  corporateRadar: PublicArticle[];
  latestMain: PublicArticle[];
  mostRead: PublicArticle[];
  marketFeature: PublicArticle;
  marketBriefs: PublicArticle[];
  worldFeature: PublicArticle;
  worldStories: PublicArticle[];
  industryFeature: PublicArticle;
  industrySecondary: PublicArticle;
  industryHeadlines: PublicArticle[];
  techFeature: PublicArticle;
  techStories: PublicArticle[];
  startupFeature: PublicArticle;
  startupSecondary: PublicArticle;
  startupHeadlines: PublicArticle[];
  economyLead: PublicArticle;
  economyHeadlines: PublicArticle[];
  leadershipFeature: PublicArticle;
  leadershipHeadlines: PublicArticle[];
  opinionGrid: PublicArticle[];
  premiumCarousel: PublicArticle[];
};

export function EditorialHero({
  lead,
  spotlight,
  perspective,
}: {
  lead: PublicArticle;
  spotlight: PublicArticle[];
  perspective: PublicArticle;
}) {
  if (!lead) return null;
  const pubDate = new Date(lead.publishedAtIso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  return (
    <section className="editorial-hero">
      <div className="hero-lead">
        <div className="hero-kicker">
          <span className="gold-dot" />
          {lead.kicker || "THE BIG PICTURE"}
          {lead.premium && <span className="exclusive-label">EXCLUSIVE</span>}
        </div>
        <h1>
          <Link href={storyHref(lead)}>{lead.title}</Link>
        </h1>
        <p>{lead.summary}</p>
        <div className="hero-byline">
          {lead.authorImage && <span className="author-avatar">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lead.authorImage} alt={lead.authorName} />
          </span>}
          <div>
            {lead.sourceUrl ? <span>{lead.authorName}</span> : <Link href={`/author/${lead.author}`}>{lead.authorName}</Link>}
            <span>
              {pubDate}{lead.readTime > 0 && ` · ${lead.readTime} min read`}
            </span>
          </div>
        </div>
        <Link className="hero-read-link" href={storyHref(lead)}>
          Read the full story <ArrowUpRight size={17} />
        </Link>
      </div>

      <Link href={storyHref(lead)} className="hero-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lead.image} alt={lead.imageAlt} loading="eager" decoding="async" fetchPriority="high" />
        <div className="hero-photo-caption">
          <span>{(lead.kicker || lead.topic).toUpperCase()}</span>
          <span>{(lead.imageCredit || "CORPORATE NEWS").toUpperCase()}</span>
        </div>
        <span className="hero-photo-badge">
          <span>CN</span> IN FOCUS
        </span>
      </Link>

      <aside className="hero-rail">
        <div className="rail-heading">
          <span className="gold-dot" />
          IN THE SPOTLIGHT
        </div>
        {spotlight.map((item) => (
          <ArticleCard key={item.slug} article={item} variant="compact" priority />
        ))}
        {perspective && (
          <div className="hero-rail-bottom">
            <span className="small-label">{perspective.category === "opinion" ? "THE DAILY PERSPECTIVE" : perspective.categoryName.toUpperCase()}</span>
            <Link href={storyHref(perspective)}>
              {perspective.title} <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
      </aside>
    </section>
  );
}

export function CorporateSection({
  feature,
  middle,
  radar,
}: {
  feature: PublicArticle;
  middle: PublicArticle[];
  radar: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section corporate-section">
      <SectionHeading title="Top Corporate Stories" href="/corporate" />
      <div className="corporate-grid">
        <ArticleCard article={feature} variant="feature" showSummary />
        <div className="corporate-middle">
          {middle.map((art) => (
            <ArticleCard key={art.slug} article={art} showSummary />
          ))}
        </div>
        <div className="corporate-headlines">
          <span className="small-label">ON THE RADAR</span>
          <HeadlineList articles={radar} />
        </div>
      </div>
    </section>
  );
}

export function LatestSection({
  latest,
  mostRead,
}: {
  latest: PublicArticle[];
  mostRead: PublicArticle[];
}) {
  if (!latest.length && !mostRead.length) return null;
  return (
    <section className="editorial-section latest-section">
      <div className="latest-main">
        <SectionHeading title="Latest News" href="/latest" />
        <div className="latest-list">
          {latest.map((article) => (
            <ArticleCard key={article.slug} article={article} variant="horizontal" showSummary />
          ))}
        </div>
      </div>
      <aside className="most-read">
        <SectionHeading title="Most Read" />
        <HeadlineList articles={mostRead} numbered />
        <div className="editor-note">
          <span className="small-label">THE EDITOR’S NOTE</span>
          <p>Clarity in a world of noise.</p>
          <span>Independent reporting. Meaningful context. Every day.</span>
          <Link href="/about">
            Our promise to you <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
    </section>
  );
}

export function MarketSection({
  feature,
  briefs,
  indices,
  gainers,
  losers,
  active,
}: {
  feature: PublicArticle;
  briefs: PublicArticle[];
  indices: PublicMarketInstrument[];
  gainers: PublicMarketInstrument[];
  losers: PublicMarketInstrument[];
  active: PublicMarketInstrument[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section market-section">
      <SectionHeading title="Market Intelligence" href="/markets" eyebrow="THE NUMBERS. THE CONTEXT." />
      <div className="market-editorial-grid">
        <div className="market-feature">
          <ArticleCard article={feature} variant="feature" showSummary />
          <div className="market-briefs">
            {briefs.map((b) => (
              <ArticleCard key={b.slug} article={b} variant="text" />
            ))}
          </div>
        </div>
        <MarketPanel indices={indices} gainers={gainers} losers={losers} active={active} />
      </div>
    </section>
  );
}

export function CorporateWorld({
  feature,
  stories,
}: {
  feature: PublicArticle;
  stories: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section corporate-world">
      <SectionHeading title="Corporate World" href="/corporate" />
      <div className="world-feature-grid">
        <Link href={storyHref(feature)} className="world-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={feature.image} alt={feature.imageAlt} loading="lazy" decoding="async" />
          <div>
            <span className="eyebrow">THE TRANSFORMATION OF INDIA INC</span>
            <h3>
              Built for tomorrow.
              <br />
              Leading from today.
            </h3>
            <span className="world-image-link">
              {feature.title} <ArrowUpRight size={17} />
            </span>
          </div>
        </Link>
        <div className="world-stories">
          {stories.map((s) => (
            <ArticleCard key={s.slug} article={s} variant="horizontal" />
          ))}
        </div>
      </div>
    </section>
  );
}

export function IndustrySection({
  feature,
  secondary,
  headlines,
}: {
  feature: PublicArticle;
  secondary: PublicArticle;
  headlines: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section industry-section">
      <SectionHeading title="Industry Insights" href="/industries" />
      <div className="industry-tabs">
        {[
          "Automobile",
          "Manufacturing",
          "Energy",
          "Healthcare",
          "Infrastructure",
          "Real Estate",
          "Retail",
          "Telecom",
          "FMCG",
          "Aviation",
          "Pharmaceuticals",
        ].map((topic) => (
          <Link href={`/industries?topic=${encodeURIComponent(topic)}`} key={topic}>
            {topic}
          </Link>
        ))}
      </div>
      <div className="industry-grid">
        <ArticleCard article={feature} variant="feature" showSummary />
        {secondary && <ArticleCard article={secondary} showSummary />}
        <div className="industry-headlines">
          <HeadlineList articles={headlines} />
        </div>
      </div>
    </section>
  );
}

export function TechnologySection({
  feature,
  stories,
}: {
  feature: PublicArticle;
  stories: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section technology-section">
      <SectionHeading title="Technology & Artificial Intelligence" href="/technology" />
      <div className="technology-grid">
        <ArticleCard article={feature} variant="feature" showSummary />
        <div className="technology-stories">
          {stories.map((s) => (
            <ArticleCard key={s.slug} article={s} variant="horizontal" showSummary />
          ))}
        </div>
        <div className="tech-insight">
          <Sparkles size={25} />
          <span className="eyebrow">THE AI BRIEF</span>
          <h3>
            Beyond the hype.
            <br />
            Inside the impact.
          </h3>
          <p>Your essential guide to how artificial intelligence is changing Indian business.</p>
          <Link href="/technology?topic=Artificial%20Intelligence">
            Explore AI coverage <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function StartupSection({
  feature,
  secondary,
  headlines,
}: {
  feature: PublicArticle;
  secondary: PublicArticle;
  headlines: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section startup-section">
      <SectionHeading title="Startups & MSME" href="/startups" />
      <div className="startup-grid">
        <ArticleCard article={feature} variant="feature" showSummary />
        {secondary && <ArticleCard article={secondary} showSummary />}
        <div className="startup-headlines">
          <span className="small-label">THE ENTREPRENEUR’S EDGE</span>
          <HeadlineList articles={headlines} />
        </div>
      </div>
    </section>
  );
}

export function EconomySection({
  lead,
  headlines,
}: {
  lead: PublicArticle;
  headlines: PublicArticle[];
}) {
  if (!lead) return null;
  const sidePhoto = headlines[0]?.image || lead.image;
  const sideAlt = headlines[0]?.imageAlt || lead.imageAlt;
  const sideHref = storyHref(headlines[0] ?? lead);

  return (
    <section className="editorial-section economy-section">
      <SectionHeading title="Economy & Policy" href="/economy" />
      <div className="economy-grid">
        <div className="economy-lead">
          <CategoryLabel article={lead} />
          <h3>
            <Link href={storyHref(lead)}>{lead.title}</Link>
          </h3>
          <p>{lead.summary}</p>
          <ArticleMeta article={lead} author />
        </div>
        <Link href={sideHref} className="economy-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sidePhoto} alt={sideAlt} loading="lazy" decoding="async" />
        </Link>
        <HeadlineList articles={headlines} />
      </div>
    </section>
  );
}

export function LeadershipSection({
  feature,
  headlines,
}: {
  feature: PublicArticle;
  headlines: PublicArticle[];
}) {
  if (!feature) return null;
  return (
    <section className="editorial-section leadership-section">
      <SectionHeading title="Leadership & Executives" href="/leadership" />
      <div className="leadership-grid">
        <Link href={storyHref(feature)} className="leadership-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={feature.image} alt={feature.imageAlt} loading="lazy" decoding="async" />
          <span>THE LEADERSHIP SERIES</span>
        </Link>
        <div className="leadership-copy">
          <span className="eyebrow">IN CONVERSATION</span>
          <h3>
            <Link href={storyHref(feature)}>{feature.title}</Link>
          </h3>
          <p>{feature.summary}</p>
          <span className="interview-author">
            {feature.authorName} <span>·</span> {feature.readTime} min read
          </span>
          <Link className="text-link" href={storyHref(feature)}>
            Read the interview <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="leadership-headlines">
          <HeadlineList articles={headlines} />
        </div>
      </div>
    </section>
  );
}

export function OpinionSection({ items }: { items: PublicArticle[] }) {
  if (!items.length) return null;
  return (
    <section className="editorial-section opinion-section">
      <SectionHeading title="Opinion & Analysis" href="/opinion" />
      <div className="opinion-grid">
        {items.map((article) => (
          <article key={article.slug}>
            <Quote size={25} />
            <CategoryLabel article={article} />
            <h3>
              <Link href={storyHref(article)}>{article.title}</Link>
            </h3>
            <p>{article.summary}</p>
            <div className="opinion-author">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {article.authorImage && <img src={article.authorImage} alt={article.authorName} loading="lazy" decoding="async" />}
              <div>
                {article.sourceUrl ? <span>{article.authorName}</span> : <Link href={`/author/${article.author}`}>{article.authorName}</Link>}
                <span>{article.authorRole}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function PremiumSection({ articles }: { articles: PublicArticle[] }) {
  if (!articles.length) return null;
  return (
    <section className="premium-section">
      <div className="container">
        <SectionHeading title="The Premium Edit" href="/premium" eyebrow="GO BEYOND THE HEADLINES" />
        <div className="premium-intro">
          <p>Exclusive reporting. Deeper insights. A clearer perspective.</p>
          <span>
            <Sparkles size={15} /> For the thoughtfully informed.
          </span>
        </div>
        <StoryCarousel articles={articles} />
      </div>
    </section>
  );
}
