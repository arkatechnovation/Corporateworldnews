import { createHash } from "node:crypto";

type PageContent = {
  title: string;
  eyebrow: string;
  introduction: string;
  sections: { title: string; text: string }[];
};

export const informationPages = {
  "about": {
    title: "About the Publication",
    eyebrow: "Corporate News",
    introduction: "A factory opening makes the business pages. For a local supplier, the bigger story may be who gets the first order and when the bill will be paid. At Corporate News, we follow both stories.",
    sections: [
      {
        title: "Indian business in a global economy",
        text: "We cover companies, markets and public policy in India, with an eye on developments overseas. When crude prices rise, for instance, we look at the cost of moving goods across India and how much of that cost reaches the shop floor.",
      },
      {
        title: "From listed companies to small businesses",
        text: "Our coverage ranges from quarterly results and boardroom changes to the everyday decisions facing founders and small manufacturers. A change in lending rules can matter as much to a workshop buying its first machine as it does to the bank financing it.",
      },
      {
        title: "What you’ll find here",
        text: "Start with the news wire for quick updates. Our longer reports put figures in context, explain how a decision came about and identify what remains unsettled. In Opinion & Analysis, contributors make their own case.",
      },
    ],
  },
  "editorial-policy": {
    title: "Editorial Policy",
    eyebrow: "Inside the newsroom",
    introduction: "Readers should be able to tell where a figure came from, who is making a claim and what we still have to check.",
    sections: [
      {
        title: "Checking the facts",
        text: "We start with original records where available, including exchange filings, court orders and government notifications. For earnings reports, we check the reporting period, the units and whether the figures cover the whole group or a single company.",
      },
      {
        title: "Fairness and attribution",
        text: "We seek a response from people and companies facing significant criticism. If a reply reaches us after publication, we assess it for an update. We use unnamed sources only when there is a good reason to protect their identity and we can corroborate the information.",
      },
      {
        title: "Independence and disclosure",
        text: "Editors decide which stories to pursue. Contributors must disclose interests that could affect their coverage. We label opinion and sponsored material so readers can distinguish them from news reports. Advertisers have no right to review independent coverage before publication.",
      },
      {
        title: "Corrections and updates",
        text: "A revised earnings forecast is an update. If we quoted the original forecast incorrectly, that’s a correction. We explain significant corrections in the article. To flag an error, send the story link, the disputed passage and any supporting record through Contact Us.",
      },
    ],
  },
  "contact": {
    title: "Contact Us",
    eyebrow: "Reader services",
    introduction: "Have a story lead, a question about your subscription or a correction for the newsroom? Choose a subject below so your message reaches the right team.",
    sections: [
      {
        title: "Send a story tip",
        text: "Tell us what happened, where and when, and who is affected. A public filing or a link to a local notice can help us get started. If you need to discuss sensitive information, ask for a follow-up before sharing documents.",
      },
      {
        title: "Report an error",
        text: "Choose Editorial feedback and include the article link, the line you believe is wrong and the source we can check. For newsletter enquiries, choose Subscription support and use the email address you subscribed with.",
      },
    ],
  },
  "advertise": {
    title: "Advertise With Us",
    eyebrow: "Commercial enquiries",
    introduction: "Planning a product launch, a trade conference or a campaign for business owners? Tell us which readers you want to reach and what you’d like them to do.",
    sections: [
      {
        title: "Choosing a placement",
        text: "A machinery supplier might want to appear alongside industry coverage. An organiser promoting a founder event may prefer a newsletter placement close to registration week. Ask us about display space, newsletter sponsorship and clearly labelled sponsored articles.",
      },
      {
        title: "Request a proposal",
        text: "Include your company name, target regions, preferred dates and approximate budget. If you already have artwork or a landing page, share a link. We can then discuss availability, rates, file specifications and delivery deadlines.",
      },
      {
        title: "Where advertising ends",
        text: "Paid placements carry a commercial label. Buying space gives an advertiser no say in our reporting, reviews or choice of interview subjects. Send press releases and news tips separately to the newsroom.",
      },
    ],
  },
  "privacy": {
    title: "Privacy Policy",
    eyebrow: "Reader information",
    introduction: "You can read public stories without creating an account. The information we use depends on whether you sign in, subscribe to a newsletter or write to us.",
    sections: [
      {
        title: "Accounts and saved stories",
        text: "When you register, we store your name, email address and a password hash. A session cookie keeps you signed in. Saved stories can be linked to your account so you can return to them on another device.",
      },
      {
        title: "On your device",
        text: "Your browser can remember your edition, language, reading theme and saved stories. Clearing site data removes local preferences and may sign you out. It leaves your account and newsletter subscription in place.",
      },
      {
        title: "Newsletters and correspondence",
        text: "We use your email address to manage your subscription and send newsletters. When you contact us, we store your name, email address, subject and message so we can handle the enquiry and follow up.",
      },
      {
        title: "Service providers",
        text: "Hosting and email providers may process information to operate the site and deliver messages. Where enabled, Google reCAPTCHA checks browser and interaction data to help prevent automated form submissions.",
      },
      {
        title: "Your choices",
        text: "Use Contact Us to request a copy, correction or deletion of your information, or to stop receiving newsletters. Write from the relevant email address so we can verify the request. Please keep passwords and financial details out of your message.",
      },
    ],
  },
  "terms": {
    title: "Terms & Conditions",
    eyebrow: "Using Corporate News",
    introduction: "These terms cover your use of Corporate News articles, newsletters, reader accounts and other features on this website.",
    sections: [
      {
        title: "Reading business and market coverage",
        text: "Check the publication date and the period covered by any figures. Stories may include illustrative examples and sample market values. Prices may be delayed. Our coverage is for general information and does not constitute personalised investment advice. Check original filings and current exchange data before acting.",
      },
      {
        title: "Sharing and republication",
        text: "You’re welcome to share links to our stories. For permission to republish an article, chart or photograph, send us the link and explain where you plan to use it. Some images and syndicated material belong to third parties who may require separate permission.",
      },
      {
        title: "Reader accounts and submissions",
        text: "Keep your sign-in details private and contact us if you suspect someone else has used your account. Send only material you have the right to share. Please don’t use our forms to send spam, impersonate others or distribute harmful files.",
      },
      {
        title: "External links and advertising",
        text: "Stories may link to filings, research and other websites. Those sites have their own terms and privacy practices. A paid placement does not imply that our editors endorse the advertised product.",
      },
    ],
  },
} satisfies Record<string, PageContent>;

// Replace only unchanged copies of the original seed content.
const legacySeeds: Record<string, string> = {
  about: "88618c2ca892d56641728c725198f7a2ea5af2d0d63c310afea9c6f6c1e184c2",
  "editorial-policy": "edfb32858b168bdccdea64d6834f858c00d412144ff9820784fd949c52b16ebc",
  advertise: "ee13a8ea11e55bdcf11ccfffe5f0c2b708587c9533cc7e9ca43f8842d572b73e",
  privacy: "6a80a7e0f3aa803a823bd70a5ae548be7fb8be494e3f243ebbcdc8da69e37bbe",
  terms: "0e936639fab945a61182e2e34e25ed0e04369e946720da5f85ca2bcc04f5f4c1",
};

export function resolvePage<T extends PageContent & { slug: string }>(page: T) {
  const { slug, title, eyebrow, introduction, sections } = page;
  if (!legacySeeds[slug]) return page;
  const content = [title, eyebrow, introduction, sections.map(s => [s.title, s.text])];
  const hash = createHash("sha256").update(JSON.stringify(content)).digest("hex");
  return hash === legacySeeds[slug]
    ? { ...page, ...informationPages[slug as keyof typeof informationPages] }
    : page;
}
