import { isConnectionLimit } from "@/db";
import type { Metadata } from "next";
import { storyHref } from "@/lib/utils";
import { MarketStrip } from "@/components/market-strip";
import { LivePulseBar } from "@/components/live-pulse-bar";
import {
  EditorialHero,
  CorporateSection,
  LatestSection,
  MarketSection,
  CorporateWorld,
  IndustrySection,
  TechnologySection,
  StartupSection,
  EconomySection,
  LeadershipSection,
  OpinionSection,
  PremiumSection,
} from "@/components/home-sections";
import { NewsletterSection } from "@/components/newsletter";
import {
  getHomepageData,
  getMarketInstruments,
} from "@/lib/queries";

export const revalidate = 45;

export const metadata: Metadata = {
  title: {
    absolute: "Corporate World News | Latest Business & Market Updates",
  },
  description:
    "Get the latest Corporate World News, business headlines, stock market updates, economy, startups, industry insights and global corporate news.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Corporate World News | Latest Business & Market Updates",
    description:
      "Get the latest business news, stock market updates and corporate headlines.",
    siteName: "Corporate World News",
    url: "/",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "/logo/Corporate_World_News_logo.png",
        width: 2085,
        height: 796,
        alt: "Corporate World News",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Corporate World News | Latest Business & Market Updates",
    description:
      "Get the latest business news, stock market updates and corporate headlines.",
    images: ["/logo/Corporate_World_News_logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function HomePage() {
  const result = await Promise.all([
    getHomepageData("india"),
    getMarketInstruments(),
  ]).catch((error) => {
    if (!isConnectionLimit(error)) throw error;
    return null;
  });
  if (!result) return <main id="main-content">News is temporarily unavailable. Please refresh shortly.</main>;
  const [home, markets] = result;

  const { slots, alerts, activeLiveBlog } = home;

  return (
    <main id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Corporate World News",
            alternateName: "CWN",
            url: "https://www.corporateworldnews.net/",
          }),
        }}
      />
      <MarketStrip initialItems={markets.strip} />
      <h1 className="sr-only">Corporate World News</h1>
      <div className="container">
        <LivePulseBar
          initialAlerts={alerts}
          latest={home.justIn[0] && {
            id: home.justIn[0].id, label: "LATEST NEWS", headline: home.justIn[0].title,
            targetUrl: storyHref(home.justIn[0]), priority: 0, startsAtIso: home.justIn[0].publishedAtIso,
          }}
          initialLive={
            activeLiveBlog
              ? {
                  slug: activeLiveBlog.slug,
                  title: activeLiveBlog.title,
                  entryCount: activeLiveBlog.entries.length,
                }
              : null
          }
        />
        <EditorialHero
          lead={slots.heroLead}
          spotlight={slots.heroSpotlight}
          perspective={slots.heroPerspective}
        />
        <CorporateSection
          feature={slots.corporateFeature}
          middle={slots.corporateMid}
          radar={slots.corporateRadar}
        />
        <LatestSection latest={slots.latestMain} mostRead={slots.mostRead} />
        <MarketSection
          feature={slots.marketFeature}
          briefs={slots.marketBriefs}
          indices={markets.indices}
          gainers={markets.gainers}
          losers={markets.losers}
          active={markets.active}
        />
        <CorporateWorld feature={slots.worldFeature} stories={slots.worldStories} />
        <IndustrySection
          feature={slots.industryFeature}
          secondary={slots.industrySecondary}
          headlines={slots.industryHeadlines}
        />
        <TechnologySection feature={slots.techFeature} stories={slots.techStories} />
        <StartupSection
          feature={slots.startupFeature}
          secondary={slots.startupSecondary}
          headlines={slots.startupHeadlines}
        />
        <EconomySection lead={slots.economyLead} headlines={slots.economyHeadlines} />
        <LeadershipSection
          feature={slots.leadershipFeature}
          headlines={slots.leadershipHeadlines}
        />
        <OpinionSection items={slots.opinionGrid} />
      </div>
      <PremiumSection articles={slots.premiumCarousel} />
      <NewsletterSection />
    </main>
  );
}
