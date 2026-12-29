import type { Metadata } from "next";
import { getPublishedVideoStories } from "@/lib/multimedia";
import { WebStoriesPlayer } from "@/components/web-stories-player";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Video News & Web Stories",
  description: "Short-form vertical business explainers, market reels, and visual briefings.",
  alternates: { canonical: "/stories" },
};

export default async function WebStoriesPage() {
  const stories = await getPublishedVideoStories();

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">VISUAL BRIEFINGS &amp; VERTICAL REELS</span>
        <h1>Video News &amp; Web Stories.</h1>
        <p>
          Fast, 60-second vertical explainers on RBI policy, quarterly earnings, market movers, and corporate strategy.
        </p>
      </div>

      <WebStoriesPlayer stories={stories} />
    </main>
  );
}
