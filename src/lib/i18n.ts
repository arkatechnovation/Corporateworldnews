export type SiteLang = "en" | "hi";

const DICTIONARY: Record<SiteLang, Record<string, string>> = {
  en: {
    edition: "Edition",
    liveUpdates: "Live Updates",
    openWire: "Open Wire",
    stories: "Web Stories",
    podcasts: "Podcasts",
    epaper: "ePaper",
    newsletter: "Newsletter",
    contact: "Contact",
    newsroomAdmin: "Newsroom Admin",
    signIn: "Sign In",
    searchPlaceholder: "Search markets, companies, news…",
    subscribe: "Subscribe",
    home: "Home",
    markets: "Markets",
    corporate: "Corporate",
    economy: "Economy",
    technology: "Technology",
    industry: "Industry",
    opinion: "Opinion",
    world: "World",
  },
  hi: {
    edition: "संस्करण",
    liveUpdates: "लाइव अपडेट्स",
    openWire: "ओपन वायर",
    stories: "वेब स्टोरीज़",
    podcasts: "पॉडकास्ट",
    epaper: "ई-पेपर",
    newsletter: "न्यूज़लेटर",
    contact: "संपर्क",
    newsroomAdmin: "न्यूज़रूम एडमिन",
    signIn: "साइन इन",
    searchPlaceholder: "बाज़ार, कंपनियाँ, समाचार खोजें…",
    subscribe: "सदस्यता लें",
    home: "होम",
    markets: "बाज़ार",
    corporate: "कॉर्पोरेट",
    economy: "अर्थव्यवस्था",
    technology: "टेक्नोलॉजी",
    industry: "उद्योग",
    opinion: "विचार",
    world: "विश्व",
  },
};

export function t(lang: SiteLang, key: string, fallback?: string): string {
  return DICTIONARY[lang]?.[key] ?? DICTIONARY.en[key] ?? fallback ?? key;
}
