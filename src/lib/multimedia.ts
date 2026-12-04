import { desc, eq } from "drizzle-orm";
import { db, videoStories, podcastEpisodes } from "@/db";

export type VideoStoryItem = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  videoUrl: string | null;
  posterUrl: string;
  durationLabel: string;
  slides: Array<{ headline: string; caption: string; imageUrl?: string }>;
  articleSlug: string | null;
  publishedAtIso: string;
};

export type PodcastEpisodeItem = {
  id: number;
  slug: string;
  title: string;
  showName: string;
  hostName: string;
  summary: string;
  audioUrl: string;
  coverUrl: string;
  durationSeconds: number;
  durationLabel: string;
  episodeNumber: number;
  publishedAtIso: string;
};

const FALLBACK_STORIES: VideoStoryItem[] = [
  {
    id: 1,
    slug: "rbi-rate-outlook-60-seconds",
    title: "RBI Liquidity & Rate Outlook in 60 Seconds",
    summary: "Why bond yields and banking stocks are pricing in a calibrated liquidity stance this quarter.",
    category: "Policy & Macro",
    videoUrl: null,
    posterUrl: "https://images.pexels.com/photos/31713110/pexels-photo-31713110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=720",
    durationLabel: "0:55",
    slides: [
      {
        headline: "RBI Holds Steady on Policy Stance",
        caption: "Core inflation remains within the 4% tolerance band while banking system liquidity tightens.",
      },
      {
        headline: "What Bond Traders Are Watching",
        caption: "10-year G-Sec yields dipped 4 bps ahead of the upcoming MPC commentary.",
      },
      {
        headline: "Impact on Corporate Borrowing",
        caption: "AAA corporate spreads remain tight as private capex pipelines accelerate.",
      },
    ],
    articleSlug: null,
    publishedAtIso: new Date().toISOString(),
  },
  {
    id: 2,
    slug: "nifty-it-earnings-wrap-reel",
    title: "IT Services Q4 Margin & Deal-Win Explainer",
    summary: "Breaking down BFSI recovery, GenAI deal pipelines, and hiring trends across Tier-1 IT firms.",
    category: "Technology",
    videoUrl: null,
    posterUrl: "https://images.pexels.com/photos/3183150/pexels-photo-3183150.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=720",
    durationLabel: "1:10",
    slides: [
      {
        headline: "Tier-1 Deal TCV Crosses $18B",
        caption: "North American banking clients resumed discretionary cloud modernization spends.",
      },
      {
        headline: "Operating Margins Expand 40 bps",
        caption: "Subcontracting optimization and utilization gains offset wage hikes.",
      },
    ],
    articleSlug: null,
    publishedAtIso: new Date(Date.now() - 3600_000).toISOString(),
  },
  {
    id: 3,
    slug: "ev-supply-chain-india-brief",
    title: "Inside India's Battery & EV Localization Push",
    summary: "How domestic cell manufacturing and PLI incentives are reshaping auto OEM economics.",
    category: "Industry",
    videoUrl: null,
    posterUrl: "https://images.pexels.com/photos/110844/pexels-photo-110844.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=720",
    durationLabel: "0:50",
    slides: [
      {
        headline: "50 GWh Cell Capacity Under Construction",
        caption: "Three conglomerates are commissioning gigafactories across Gujarat and Tamil Nadu.",
      },
      {
        headline: "Two-Wheeler EV Penetration Hits 7.8%",
        caption: "Falling LFP pack prices are narrowing the upfront cost gap with ICE scooters.",
      },
    ],
    articleSlug: null,
    publishedAtIso: new Date(Date.now() - 7200_000).toISOString(),
  },
];

const FALLBACK_PODCASTS: PodcastEpisodeItem[] = [
  {
    id: 1,
    slug: "morning-market-brief-nifty-global-cues",
    title: "Morning Market Brief: Nifty Opening Cues, FII Flows & Crude",
    showName: "Morning Market Brief",
    hostName: "Aarav Mehta & Markets Desk",
    summary: "Your 7-minute pre-market audio briefing covering GIFT Nifty cues, US Treasury yields, Brent crude, and key corporate earnings to watch before 9:15 AM IST.",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    coverUrl: "https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=700",
    durationSeconds: 420,
    durationLabel: "07:00",
    episodeNumber: 142,
    publishedAtIso: new Date().toISOString(),
  },
  {
    id: 2,
    slug: "corporate-deep-dive-semiconductor-fab-economics",
    title: "Corporate Deep Dive: India's Semiconductor Fab Economics",
    showName: "Corporate Deep Dive",
    hostName: "Meera Nair",
    summary: "An institutional breakdown of capital intensity, OSAT packaging margins, and global foundry partnerships shaping India's chip ambitions.",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    coverUrl: "https://images.pexels.com/photos/2582937/pexels-photo-2582937.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=700",
    durationSeconds: 840,
    durationLabel: "14:00",
    episodeNumber: 48,
    publishedAtIso: new Date(Date.now() - 86400_000).toISOString(),
  },
  {
    id: 3,
    slug: "closing-bell-wrap-banking-credit-growth",
    title: "Closing Bell Wrap: Credit Growth vs. Deposit Mobilisation",
    showName: "Closing Bell Wrap",
    hostName: "Rohan Kulkarni",
    summary: "End-of-day wrap on private bank NIMs, PSU lender asset quality, and institutional block deals.",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    coverUrl: "https://images.pexels.com/photos/7567443/pexels-photo-7567443.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=700",
    durationSeconds: 510,
    durationLabel: "08:30",
    episodeNumber: 141,
    publishedAtIso: new Date(Date.now() - 172800_000).toISOString(),
  },
];

export async function getPublishedVideoStories(): Promise<VideoStoryItem[]> {
  try {
    const rows = await db
      .select()
      .from(videoStories)
      .where(eq(videoStories.isPublished, true))
      .orderBy(desc(videoStories.publishedAt))
      .limit(24);
    if (!rows.length) return FALLBACK_STORIES;
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      category: r.category,
      videoUrl: r.videoUrl,
      posterUrl: r.posterUrl,
      durationLabel: r.durationLabel,
      slides: r.slides || [],
      articleSlug: r.articleSlug,
      publishedAtIso: r.publishedAt.toISOString(),
    }));
  } catch {
    return FALLBACK_STORIES;
  }
}

export async function getPublishedPodcastEpisodes(): Promise<PodcastEpisodeItem[]> {
  try {
    const rows = await db
      .select()
      .from(podcastEpisodes)
      .where(eq(podcastEpisodes.isPublished, true))
      .orderBy(desc(podcastEpisodes.publishedAt))
      .limit(24);
    if (!rows.length) return FALLBACK_PODCASTS;
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      showName: r.showName,
      hostName: r.hostName,
      summary: r.summary,
      audioUrl: r.audioUrl,
      coverUrl: r.coverUrl,
      durationSeconds: r.durationSeconds,
      durationLabel: r.durationLabel,
      episodeNumber: r.episodeNumber,
      publishedAtIso: r.publishedAt.toISOString(),
    }));
  } catch {
    return FALLBACK_PODCASTS;
  }
}
