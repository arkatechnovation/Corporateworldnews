export type Category = { slug: string; name: string; short: string; description: string; topics: string[] };
export type Author = { slug: string; name: string; role: string; bio: string; image: string };
export type Article = { slug: string; title: string; summary: string; category: string; topic: string; author: string; image: string; imageAlt: string; time: string; readTime: number; premium?: boolean; body?: string[] };

export const photos = {
  skyline: "https://images.pexels.com/photos/31713110/pexels-photo-31713110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=1400",
  city: "https://images.pexels.com/photos/38986358/pexels-photo-38986358.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  meeting: "https://images.pexels.com/photos/8068807/pexels-photo-8068807.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  boardroom: "https://images.pexels.com/photos/7433919/pexels-photo-7433919.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  business: "https://images.pexels.com/photos/7433840/pexels-photo-7433840.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  building: "https://images.pexels.com/photos/946310/pexels-photo-946310.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  glass: "https://images.pexels.com/photos/1313534/pexels-photo-1313534.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  markets: "https://images.pexels.com/photos/38892300/pexels-photo-38892300.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  stocks: "https://images.pexels.com/photos/39277916/pexels-photo-39277916.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  factory: "https://images.pexels.com/photos/7178310/pexels-photo-7178310.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  manufacturing: "https://images.pexels.com/photos/3970342/pexels-photo-3970342.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  chip: "https://images.pexels.com/photos/9242891/pexels-photo-9242891.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  ai: "https://images.pexels.com/photos/28767589/pexels-photo-28767589.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  startup: "https://images.pexels.com/photos/6804068/pexels-photo-6804068.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  team: "https://images.pexels.com/photos/16323454/pexels-photo-16323454.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  solar: "https://images.pexels.com/photos/18306343/pexels-photo-18306343.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  energy: "https://images.pexels.com/photos/4320449/pexels-photo-4320449.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  car: "https://images.pexels.com/photos/2449452/pexels-photo-2449452.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  parliament: "https://images.pexels.com/photos/19883686/pexels-photo-19883686.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100",
  portrait: "https://images.pexels.com/photos/34299170/pexels-photo-34299170.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=600",
  portraitWoman: "https://images.pexels.com/photos/27086922/pexels-photo-27086922.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=600",
};

export const authors: Author[] = [
  { slug: "ananya-sharma", name: "Ananya Sharma", role: "Senior Business Correspondent", bio: "Ananya covers India’s largest companies, boardroom strategy and the changing shape of corporate India. Her reporting connects the decisions of business leaders with the people and markets they affect.", image: photos.portraitWoman },
  { slug: "arjun-mehta", name: "Arjun Mehta", role: "Markets & Finance Editor", bio: "Arjun leads our markets coverage, bringing clarity to equities, monetary policy and the global flows shaping Indian investment. He has spent over a decade reporting on financial markets.", image: photos.portrait },
  { slug: "priya-nair", name: "Priya Nair", role: "Technology & Startups Editor", bio: "Priya reports at the intersection of technology, entrepreneurship and capital. She follows India’s startup ecosystem and the enterprise innovations changing how businesses operate.", image: photos.portraitWoman },
  { slug: "vikram-sen", name: "Vikram Sen", role: "Economy & Policy Editor", bio: "Vikram explains the economic decisions that shape everyday business. His work focuses on fiscal policy, trade and the structural forces behind India’s growth story.", image: photos.portrait },
  { slug: "rohan-kapoor", name: "Rohan Kapoor", role: "Industry & Leadership Correspondent", bio: "Rohan covers manufacturing, infrastructure and the leaders building India’s next generation of businesses. He specialises in on-the-ground reporting and executive interviews.", image: photos.portrait },
  { slug: "meera-iyer", name: "Meera Iyer", role: "Columnist & Senior Analyst", bio: "Meera writes about corporate governance, investment strategy and the long-term changes reshaping global business. Her analysis puts market noise into perspective.", image: photos.portraitWoman },
];

export const categories: Category[] = [
  { slug: "corporate", name: "Corporate News", short: "Corporate", description: "Inside India’s boardrooms. The decisions, leaders and businesses shaping corporate India.", topics: ["All", "Company News", "M&A", "Results", "Investments", "Governance"] },
  { slug: "markets", name: "Markets", short: "Markets", description: "Market-moving news, independent analysis and a clearer view of your investments.", topics: ["All", "Stocks", "IPO", "Banking", "Finance", "Mutual Funds", "Commodities", "Global Markets"] },
  { slug: "economy", name: "Economy & Policy", short: "Economy", description: "The policies, people and numbers behind India’s economic transformation.", topics: ["All", "GDP", "RBI", "Government Policy", "Inflation", "Trade", "Budget"] },
  { slug: "industries", name: "Industry Insights", short: "Industries", description: "Deep coverage of the sectors powering a new era of Indian enterprise.", topics: ["All", "Automobile", "Manufacturing", "Energy", "Healthcare", "Infrastructure", "Real Estate", "Retail", "Telecom", "FMCG", "Aviation", "Pharmaceuticals"] },
  { slug: "technology", name: "Technology & AI", short: "Technology", description: "The innovations, companies and ideas redefining the future of business.", topics: ["All", "Artificial Intelligence", "Enterprise Tech", "Cybersecurity", "Software", "Innovation"] },
  { slug: "startups", name: "Startups", short: "Startups", description: "Meet the founders, follow the funding and discover the next generation of Indian businesses.", topics: ["All", "Funding", "Founder Stories", "Venture Capital", "Entrepreneurship"] },
  { slug: "msme", name: "MSME & Entrepreneurship", short: "MSME", description: "Small businesses. Big ambitions. Essential intelligence for India’s entrepreneurial backbone.", topics: ["All", "Small Business", "Growth", "Finance", "Policy"] },
  { slug: "leadership", name: "Leadership & Executives", short: "Leadership", description: "The people behind the decisions. Candid conversations with business leaders and change-makers.", topics: ["All", "Interviews", "Appointments", "CEO Insights", "Founder Stories"] },
  { slug: "world", name: "World Business", short: "World", description: "Global developments, international markets and what they mean for Indian business.", topics: ["All", "Global Markets", "Trade", "Companies", "Policy"] },
  { slug: "opinion", name: "Opinion & Analysis", short: "Opinion", description: "Independent perspectives. Expert insight. The context beyond the headlines.", topics: ["All", "Editorial", "Expert Opinion", "Analysis", "Guest Column"] },
];

const a = (slug: string, title: string, summary: string, category: string, topic: string, author: string, image: string, time = "2 hours ago", readTime = 5, premium = false): Article => ({ slug, title, summary, category, topic, author, image, imageAlt: `${topic}: ${title}`, time, readTime, premium });

export const articles: Article[] = [
  a("india-inc-next-chapter", "India Inc’s next chapter: A $1 trillion opportunity", "From boardroom ambition to global influence, Indian companies are rewriting the rules of growth. The next decade could belong to them.", "corporate", "The Big Picture", "ananya-sharma", photos.skyline, "35 minutes ago", 8, true),
  a("tata-motors-ev-expansion", "Tata Motors accelerates EV push with ₹18,000 crore investment", "A new generation of electric vehicles and local battery manufacturing is at the heart of the company’s expansion strategy.", "industries", "Automobile", "rohan-kapoor", photos.car, "42 minutes ago", 4),
  a("rbi-rate-decision", "RBI holds rates steady, signals a measured path ahead", "The central bank balances resilient domestic demand with global uncertainty as inflation moves closer to its target.", "economy", "RBI", "vikram-sen", photos.parliament, "1 hour ago", 5),
  a("reliance-green-energy", "Reliance doubles down on green energy with new gigafactory", "The energy major is scaling up solar and battery production as it builds an integrated clean-energy ecosystem.", "corporate", "Investments", "ananya-sharma", photos.solar, "1 hour ago", 6),
  a("india-ai-enterprise", "India’s AI moment: Enterprise adoption moves from pilots to scale", "Indian technology firms are turning artificial intelligence from an experiment into a measurable business advantage.", "technology", "Artificial Intelligence", "priya-nair", photos.chip, "2 hours ago", 7, true),
  a("hdfc-bank-results", "HDFC Bank posts strong quarterly earnings as credit demand rises", "Retail lending and a healthy deposit franchise underpin another quarter of steady performance.", "markets", "Banking", "arjun-mehta", photos.glass, "2 hours ago", 4),
  a("markets-record-high", "Sensex scales fresh highs as banking and IT stocks lead the rally", "Domestic institutional buying supports benchmark indices as investor confidence improves across sectors.", "markets", "Stocks", "arjun-mehta", photos.markets, "18 minutes ago", 3),
  a("adani-infrastructure", "Adani Group unveils next phase of its infrastructure expansion", "New investments in logistics and transport aim to strengthen India’s supply-chain backbone.", "corporate", "Company News", "rohan-kapoor", photos.building, "3 hours ago", 5),
  a("infosys-ai-deals", "Infosys sees fresh momentum in AI-led enterprise contracts", "Large transformation deals and a growing order book signal a new cycle for India’s IT sector.", "technology", "Enterprise Tech", "priya-nair", photos.startup, "3 hours ago", 4),
  a("startup-funding-resurgence", "Indian startups find their stride as funding makes a comeback", "Investors are returning to profitable, focused businesses with a clear route to sustainable growth.", "startups", "Funding", "priya-nair", photos.team, "4 hours ago", 6),
  a("manufacturing-india", "Make in India 2.0: The factories powering a new growth engine", "Manufacturers are expanding capacity, deepening supply chains and creating skilled jobs beyond the metros.", "industries", "Manufacturing", "rohan-kapoor", photos.factory, "4 hours ago", 8, true),
  a("msme-digital-growth", "Small businesses, big ambitions: The digital rise of Indian MSMEs", "Affordable software and online marketplaces are opening up new opportunities for India’s small enterprises.", "msme", "Small Business", "ananya-sharma", photos.team, "5 hours ago", 5),
  a("leadership-new-playbook", "The CEO’s new playbook: Leading in an age of constant change", "In a candid conversation, business leaders share how they are building resilient organisations for a new era.", "leadership", "Interviews", "rohan-kapoor", photos.portrait, "5 hours ago", 9, true),
  a("global-trade-reset", "A global trade reset puts Indian exporters in the spotlight", "Supply-chain diversification is creating opportunities for Indian manufacturers in new international markets.", "world", "Trade", "vikram-sen", photos.factory, "6 hours ago", 6),
  a("india-growth-outlook", "India’s growth story is entering a more demanding chapter", "The next phase of expansion will depend less on momentum and more on productivity, investment and institutional reform.", "opinion", "Editorial", "meera-iyer", photos.city, "6 hours ago", 7, true),
  a("ipo-pipeline", "IPO pipeline builds as a new wave of companies eyes public markets", "Stronger investor appetite and improving fundamentals are bringing more issuers back to the market.", "markets", "IPO", "arjun-mehta", photos.stocks, "7 hours ago", 4),
  a("tcs-cloud-partnership", "TCS expands global cloud partnership to power enterprise transformation", "The collaboration combines industry expertise with next-generation cloud infrastructure for international clients.", "corporate", "Company News", "ananya-sharma", photos.business, "7 hours ago", 4),
  a("ma-steel-deal", "Steel sector consolidation gathers pace with a $2 billion deal", "A landmark acquisition reflects renewed confidence in domestic infrastructure and industrial demand.", "corporate", "M&A", "rohan-kapoor", photos.manufacturing, "8 hours ago", 6),
  a("corporate-governance", "Why corporate governance is becoming a competitive advantage", "Boards are putting transparency, succession planning and stakeholder trust at the centre of strategy.", "corporate", "Governance", "meera-iyer", photos.boardroom, "8 hours ago", 7),
  a("itc-diversification", "ITC’s diversification strategy delivers a new phase of growth", "A broad consumer portfolio and a disciplined approach to capital allocation strengthen the company’s outlook.", "corporate", "Results", "ananya-sharma", photos.meeting, "9 hours ago", 5),
  a("mutual-fund-flows", "Mutual fund inflows hit a new milestone as retail participation grows", "Systematic investment plans continue to bring first-time investors into India’s equity markets.", "markets", "Mutual Funds", "arjun-mehta", photos.markets, "9 hours ago", 4),
  a("gold-safe-haven", "Gold holds firm as investors seek stability amid global uncertainty", "Central-bank demand and shifting interest-rate expectations support the precious metal.", "markets", "Commodities", "arjun-mehta", photos.stocks, "10 hours ago", 3),
  a("fed-policy", "Fed policy shift puts global markets on a new footing", "Investors reassess growth expectations as the US central bank signals a more flexible approach.", "world", "Global Markets", "vikram-sen", photos.glass, "10 hours ago", 5),
  a("gdp-growth", "India’s GDP outlook remains resilient despite external headwinds", "Domestic consumption and public investment are providing a stable foundation for the economy.", "economy", "GDP", "vikram-sen", photos.city, "11 hours ago", 6),
  a("budget-tax-reforms", "Budget 2027: The tax reforms businesses want to see", "Simpler compliance, incentives for investment and clarity on digital taxation top industry wish lists.", "economy", "Budget", "vikram-sen", photos.parliament, "11 hours ago", 7),
  a("inflation-outlook", "Cooling inflation gives policymakers room to reassess priorities", "Lower food prices are easing pressure on household budgets while services inflation remains sticky.", "economy", "Inflation", "meera-iyer", photos.city, "12 hours ago", 4),
  a("clean-energy-investment", "Clean energy attracts a record wave of private investment", "Solar, storage and transmission projects are drawing capital as India accelerates its energy transition.", "industries", "Energy", "rohan-kapoor", photos.energy, "12 hours ago", 6),
  a("healthcare-expansion", "Hospital chains expand beyond metros to meet rising demand", "New facilities and digital care platforms are bringing specialist services closer to underserved communities.", "industries", "Healthcare", "ananya-sharma", photos.business, "13 hours ago", 5),
  a("infrastructure-corridors", "New infrastructure corridors reshape India’s industrial map", "Integrated transport networks are making smaller cities more attractive to manufacturers and investors.", "industries", "Infrastructure", "rohan-kapoor", photos.building, "13 hours ago", 6),
  a("real-estate-office", "Grade-A office demand signals confidence in India’s growth story", "Global capability centres and domestic technology firms are driving demand for premium workspaces.", "industries", "Real Estate", "ananya-sharma", photos.glass, "14 hours ago", 5),
  a("retail-consumption", "The next chapter of Indian retail is being written in smaller cities", "Rising aspirations and better connectivity are unlocking a powerful new consumer market.", "industries", "Retail", "meera-iyer", photos.city, "14 hours ago", 5),
  a("telecom-5g", "5G enterprise services open a new revenue chapter for telecom", "Private networks and industrial connectivity are moving beyond trials into commercial deployment.", "industries", "Telecom", "priya-nair", photos.chip, "15 hours ago", 4),
  a("fmcg-rural-demand", "FMCG companies look to rural demand for their next growth cycle", "A better monsoon outlook and wider distribution networks are reviving consumer sentiment.", "industries", "FMCG", "ananya-sharma", photos.meeting, "15 hours ago", 4),
  a("aviation-expansion", "Indian aviation prepares for take-off as capacity expands", "Airlines are adding routes and modern fleets to meet the country’s fast-growing travel demand.", "industries", "Aviation", "rohan-kapoor", photos.building, "16 hours ago", 5),
  a("pharma-innovation", "Indian pharma bets on innovation to move up the value chain", "A new generation of research partnerships is shifting the sector beyond generics into specialised therapies.", "industries", "Pharmaceuticals", "ananya-sharma", photos.chip, "16 hours ago", 6),
  a("cybersecurity-priority", "Cybersecurity becomes a boardroom priority for Indian enterprises", "As digital operations expand, leaders are treating resilience as a core business capability.", "technology", "Cybersecurity", "priya-nair", photos.ai, "17 hours ago", 5),
  a("saas-global", "India’s SaaS founders are building for the world from day one", "A new cohort of software companies is combining deep product expertise with global go-to-market ambition.", "technology", "Software", "priya-nair", photos.startup, "17 hours ago", 6),
  a("venture-capital", "Venture capital’s new rules: Profitability before scale", "Investors are backing businesses that demonstrate capital discipline and a compelling route to durable returns.", "startups", "Venture Capital", "priya-nair", photos.business, "18 hours ago", 6),
  a("founder-story", "From a small workshop to a global brand: A founder’s journey", "An entrepreneur’s patient approach to product quality and customer trust is paying off in new markets.", "startups", "Founder Stories", "rohan-kapoor", photos.manufacturing, "18 hours ago", 8, true),
  a("msme-credit", "A new credit framework gives MSMEs room to grow", "Digital lending and alternative data are helping small businesses access finance on more transparent terms.", "msme", "Finance", "arjun-mehta", photos.meeting, "19 hours ago", 5),
  a("msme-export", "Small businesses find a bigger stage in global e-commerce", "Export-focused platforms are connecting Indian producers directly with international customers.", "msme", "Growth", "ananya-sharma", photos.team, "20 hours ago", 4),
  a("ceo-appointment", "A new generation of leaders takes the helm at India Inc", "Executive appointments reflect a growing emphasis on digital capability and transformation experience.", "leadership", "Appointments", "rohan-kapoor", photos.portraitWoman, "20 hours ago", 4),
  a("leadership-culture", "Building a culture that outlasts the founder", "Leadership teams are learning to turn individual conviction into enduring organisational capability.", "leadership", "CEO Insights", "meera-iyer", photos.boardroom, "21 hours ago", 6),
  a("us-india-trade", "US-India trade ties deepen as businesses look beyond tariffs", "Technology, services and manufacturing partnerships are building a more resilient bilateral relationship.", "world", "Trade", "vikram-sen", photos.meeting, "22 hours ago", 6),
  a("global-investment", "Global capital is rethinking its India strategy", "Long-term investors are looking beyond short-term valuations to the country’s structural growth drivers.", "world", "Companies", "arjun-mehta", photos.glass, "23 hours ago", 5),
  a("investing-long-view", "The case for taking the long view in a noisy market", "Why patient capital and a clear investment framework matter more than chasing the next headline.", "opinion", "Expert Opinion", "meera-iyer", photos.markets, "1 day ago", 7, true),
  a("future-of-work", "The future of work is not a place. It is a business model.", "Flexible organisations are redefining productivity, talent and the relationship between people and work.", "opinion", "Analysis", "priya-nair", photos.team, "1 day ago", 6),
  a("industrial-policy", "Industrial policy needs a sharper focus on execution", "India’s manufacturing ambitions will depend on the quality of implementation as much as the scale of incentives.", "opinion", "Guest Column", "vikram-sen", photos.factory, "1 day ago", 8),
];

export const marketIndices = [
  { name: "NIFTY 50", value: "25,342.80", change: "+0.72%", up: true },
  { name: "SENSEX", value: "82,725.28", change: "+0.68%", up: true },
  { name: "BANK NIFTY", value: "56,184.30", change: "+0.91%", up: true },
  { name: "NIFTY IT", value: "39,215.65", change: "−0.24%", up: false },
  { name: "USD/INR", value: "83.72", change: "−0.08%", up: false },
  { name: "GOLD", value: "₹76,420", change: "+0.35%", up: true },
  { name: "CRUDE OIL", value: "$74.82", change: "−0.42%", up: false },
];

export const stockData = {
  "Top gainers": [{ name: "Tata Motors", symbol: "TATAMOTORS", value: "982.45", change: "+3.24%", up: true }, { name: "HDFC Bank", symbol: "HDFCBANK", value: "1,745.60", change: "+2.18%", up: true }, { name: "Reliance", symbol: "RELIANCE", value: "2,984.30", change: "+1.86%", up: true }, { name: "Bajaj Finance", symbol: "BAJFINANCE", value: "7,128.50", change: "+1.72%", up: true }],
  "Top losers": [{ name: "Infosys", symbol: "INFY", value: "1,842.70", change: "−1.42%", up: false }, { name: "Wipro", symbol: "WIPRO", value: "528.35", change: "−1.18%", up: false }, { name: "HCL Tech", symbol: "HCLTECH", value: "1,682.10", change: "−0.94%", up: false }, { name: "Tech Mahindra", symbol: "TECHM", value: "1,574.80", change: "−0.76%", up: false }],
  "Most active": [{ name: "Reliance", symbol: "RELIANCE", value: "2,984.30", change: "+1.86%", up: true }, { name: "Tata Motors", symbol: "TATAMOTORS", value: "982.45", change: "+3.24%", up: true }, { name: "ICICI Bank", symbol: "ICICIBANK", value: "1,248.90", change: "+1.12%", up: true }, { name: "Bharti Airtel", symbol: "BHARTIARTL", value: "1,638.20", change: "+0.85%", up: true }],
};

export const getArticle = (slug: string) => articles.find((article) => article.slug === slug);
export const getAuthor = (slug: string) => authors.find((author) => author.slug === slug) || authors[0];
export const getCategory = (slug: string) => categories.find((category) => category.slug === slug);
export const categoryArticles = (slug: string) => articles.filter((article) => article.category === slug);

export function articleBody(article: Article): string[] {
  if (article.body) return article.body;
  const category = getCategory(article.category);
  return [
    `${article.summary} The development comes at a pivotal moment for Indian business, as companies reassess their priorities in a rapidly changing economic landscape.`,
    `Industry executives say the shift reflects a more considered approach to growth. Rather than chasing expansion for its own sake, businesses are increasingly focused on the quality of investment, customer value and the resilience of their operating models.`,
    `In the ${category?.short.toLowerCase() || "business"} sector, the conversation has moved beyond short-term results. Leaders are asking how to build capabilities that will remain relevant over the next decade, while keeping a close eye on the demands of today’s market.`,
    `Analysts point to a combination of domestic demand, improving infrastructure and a deeper pool of skilled talent as important foundations. Yet they also caution that execution will determine which companies turn opportunity into sustained performance.`,
    `The implications extend beyond the largest companies. Smaller suppliers, technology partners and service providers are finding new opportunities as investment flows through the wider ecosystem. For many, the challenge is to scale without losing the focus that made them successful.`,
    `Looking ahead, investors will be watching for evidence of disciplined capital allocation, transparent reporting and a clear connection between strategy and outcomes. The strongest businesses are likely to be those that combine ambition with an ability to adapt.`,
    `As ${article.topic.toLowerCase()} continues to evolve, one thing is clear: the next phase of Indian business will reward companies that understand their customers, invest in their people and take a genuinely long-term view.`,
  ];
}

articles[0].body = [
  "India’s corporate landscape is entering a defining new chapter. From the boardrooms of Mumbai to the technology corridors of Bengaluru, a generation of business leaders is looking beyond domestic growth and towards a far bigger ambition: building globally competitive companies at scale.",
  "The opportunity is substantial. A combination of demographic strength, accelerating digital adoption and sustained infrastructure investment is creating a platform for expansion that few major economies can match. For India Inc, the question is no longer whether it can grow, but how it can grow differently.",
  "Across sectors, the evidence is becoming harder to ignore. Manufacturing investment is rising, the services economy is moving up the value chain, and Indian companies are increasingly confident about competing in international markets. The common thread is a shift from simply serving demand to shaping it.",
  "Executives point to a more mature approach to capital allocation. Balance sheets are stronger than they were a decade ago, and boards are placing greater emphasis on return on invested capital, operational discipline and the ability to withstand shocks. The result is a more selective, but potentially more durable, investment cycle.",
  "Technology is an important part of this transformation. Artificial intelligence, connected supply chains and digital customer platforms are helping businesses improve productivity without sacrificing quality. The opportunity is not confined to technology companies: manufacturers, financial institutions and consumer businesses are all rethinking how they operate.",
  "But ambition alone will not be enough. The next phase of expansion will require deeper skills, more reliable infrastructure and a regulatory environment that supports innovation while protecting trust. The companies that succeed will be those that invest in these foundations early.",
  "For investors, the message is to look beyond headline growth. The most compelling opportunities may lie in businesses with strong governance, a clear competitive advantage and a management team capable of executing a long-term strategy. Patience, in this cycle, could prove to be a valuable asset.",
  "India’s next corporate chapter is still being written. What is already clear is that the companies shaping it are thinking bigger, acting with greater discipline and recognising that global relevance begins with excellence at home.",
];
