import type { Metadata } from "next";
import { getPublishedPodcastEpisodes } from "@/lib/multimedia";
import { PodcastHubClient } from "@/components/podcast-hub-client";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Podcasts & Audio Briefings",
  description: "Daily morning market briefings, closing bell wraps, and corporate deep-dive podcasts.",
  alternates: { canonical: "/podcasts" },
};

export default async function PodcastsPage() {
  const episodes = await getPublishedPodcastEpisodes();

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">AUDIO BRIEFINGS &amp; PODCASTS</span>
        <h1>Morning Market Briefs &amp; Deep Dives.</h1>
        <p>
          Studio-produced audio briefings from the Corporate News desk. Listen before the opening bell or on your commute.
        </p>
      </div>

      <PodcastHubClient episodes={episodes} />
    </main>
  );
}
