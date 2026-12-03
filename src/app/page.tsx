import { MarketStrip } from "@/components/market-strip";
import { EditorialHero, BreakingNews, CorporateSection, LatestSection, MarketSection, CorporateWorld, IndustrySection, TechnologySection, StartupSection, EconomySection, LeadershipSection, OpinionSection, PremiumSection } from "@/components/home-sections";
import { NewsletterSection } from "@/components/newsletter";

export default function HomePage() {
  return <main id="main-content"><MarketStrip /><div className="container"><BreakingNews /><EditorialHero /><CorporateSection /><LatestSection /><MarketSection /><CorporateWorld /><IndustrySection /><TechnologySection /><StartupSection /><EconomySection /><LeadershipSection /><OpinionSection /></div><PremiumSection /><NewsletterSection /></main>;
}
