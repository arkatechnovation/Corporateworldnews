"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, Search, UserRound, Menu, X, ArrowUpRight, Sun, Moon, BookOpen, Languages } from "lucide-react";
import { Brand } from "@/components/brand";
import { useReader } from "@/components/reader-provider";
import { t } from "@/lib/i18n";
import type { PublicCategory } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const subnav = [
  "Banking",
  "Finance",
  "Automobile",
  "Manufacturing",
  "Energy",
  "Healthcare",
  "Infrastructure",
  "Real Estate",
  "Retail",
  "Telecom",
  "FMCG",
  "Pharmaceuticals",
];

export function Header({ categories }: { categories: PublicCategory[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openSearch, openSubscribe, openAccount, edition, setEdition, theme, setTheme, lang, setLang, reader } = useReader();
  const nextTheme = theme === "light" ? "sepia" : theme === "sepia" ? "dark" : "light";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdown, setDropdown] = useState<string | null>(null);

  const nav = [
    { slug: "", name: "Home" },
    { slug: "latest", name: "Latest News" },
    ...categories.filter((c) => c.showInMainNav).map((c) => ({ slug: c.slug, name: c.short })),
  ];

  return (
    <header className="site-header">
      <div className="utility-bar">
        <div className="container utility-inner">
          <div className="utility-left">
            <span className="date-label">{formatDate()}</span>
            <span className="utility-divider" />
            <label className="edition-select">
              <select
                aria-label="Select edition"
                value={edition}
                onChange={(e) => {
                  setEdition(e.target.value);
                  router.push(e.target.value === "Global" ? "/world" : "/");
                }}
              >
                <option>India</option>
                <option>Global</option>
              </select>
              <span>{t(lang, "edition")}</span>
              <ChevronDown size={11} />
            </label>
          </div>
          <div className="utility-links">
            <Link href="/live">{t(lang, "liveUpdates")}</Link>
            <Link href="/wire">{t(lang, "openWire")}</Link>
            <Link href="/stories">{t(lang, "stories")}</Link>
            <Link href="/podcasts">{t(lang, "podcasts")}</Link>
            <Link href="/epaper">{t(lang, "epaper")}</Link>
            <Link href="/#newsletter">{t(lang, "newsletter")}</Link>
            <Link href="/contact" target="_blank" rel="noopener noreferrer">{t(lang, "contact")}</Link>
            <Link href="/admin">{t(lang, "newsroomAdmin")}</Link>
           
            <button
              type="button"
              onClick={() => setTheme(nextTheme)}
              title={`Reading theme: ${theme} (click to switch to ${nextTheme})`}
              aria-label={`Switch reading theme (current: ${theme})`}
            >
              {theme === "light" && <Sun size={11} />}
              {theme === "sepia" && <BookOpen size={11} />}
              {theme === "dark" && <Moon size={11} />}
              <span style={{ textTransform: "capitalize" }}>{theme}</span>
            </button>
            <button onClick={openAccount}>
              <span>{reader ? reader.name.split(" ")[0] : t(lang, "signIn")}</span> <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>

      <div className="container masthead">
        <div className="masthead-brand">
          <button
            className="mobile-menu-button icon-button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Open navigation"
          >
            {mobileOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
          <Brand />
        </div>
        <div className="masthead-actions">
          <button className="header-search" onClick={openSearch} aria-label="Search news, companies & more">
            <Search size={17} />
            <span>Search news, companies & more</span>
            <kbd>⌘ K</kbd>
          </button>
          <button className="gold-button subscribe-button" onClick={openSubscribe}>
            Subscribe <ArrowUpRight size={15} />
          </button>
          <button className="account-button icon-button" onClick={openAccount} aria-label="Reader account">
            <UserRound size={20} />
          </button>
        </div>
      </div>

      <div className="main-nav-wrap">
        <nav className="container main-nav" aria-label="Main navigation">
          {nav.map((item) => {
            const cat = categories.find((c) => c.slug === item.slug);
            const hasTopics = Boolean(cat && cat.topics.filter((t) => t !== "All").length > 0 && ["corporate", "markets", "industries", "technology"].includes(item.slug));
            return (
              <div
                key={item.slug}
                className="nav-item"
                onMouseEnter={() => setDropdown(item.slug)}
                onMouseLeave={() => setDropdown(null)}
              >
                <Link
                  href={item.slug ? `/${item.slug}` : "/"}
                  className={pathname === (item.slug ? `/${item.slug}` : "/") ? "active" : ""}
                >
                  {item.name}
                  {hasTopics && <ChevronDown size={11} />}
                </Link>
                {dropdown === item.slug && hasTopics && cat && (
                  <div className="nav-dropdown">
                    {cat.topics
                      .filter((t) => t !== "All")
                      .map((topic) => (
                        <Link key={topic} href={`/${item.slug}?topic=${encodeURIComponent(topic)}`}>
                          {topic}
                          <ArrowUpRight size={13} />
                        </Link>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
          <div
            className="nav-item more-nav"
            onMouseEnter={() => setDropdown("more")}
            onMouseLeave={() => setDropdown(null)}
          >
            <button onClick={() => setDropdown(dropdown === "more" ? null : "more")}>
              More <ChevronDown size={11} />
            </button>
            {dropdown === "more" && (
              <div className="nav-dropdown">
                <Link href="/live">Live Coverage</Link>
                <Link href="/wire">Open Wire</Link>
                <Link href="/premium">Premium Stories</Link>
                <Link href="/trending">Trending News</Link>
                <Link href="/epaper">Digital ePaper</Link>
                <Link href="/about" target="_blank" rel="noopener noreferrer">About the Publication</Link>
                <Link href="/editorial-policy" target="_blank" rel="noopener noreferrer">Editorial Policy</Link>
                <Link href="/contact" target="_blank" rel="noopener noreferrer">Contact Us</Link>
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className="secondary-nav">
        <nav className="container" aria-label="Industry topics">
          {subnav.map((topic) => (
            <Link
              key={topic}
              href={
                topic === "Banking" || topic === "Finance"
                  ? `/markets?topic=${topic === "Banking" ? "Banking" : "Finance"}`
                  : `/industries?topic=${encodeURIComponent(topic)}`
              }
            >
              {topic}
            </Link>
          ))}
        </nav>
      </div>

      {mobileOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {nav.map((item) => (
            <Link
              href={item.slug ? `/${item.slug}` : "/"}
              key={item.slug}
              onClick={() => setMobileOpen(false)}
            >
              {item.name}
              <ArrowUpRight size={16} />
            </Link>
          ))}
          <Link href="/live" onClick={() => setMobileOpen(false)}>
            Live Updates
            <ArrowUpRight size={16} />
          </Link>
          <Link href="/premium" onClick={() => setMobileOpen(false)}>
            Premium Stories
            <ArrowUpRight size={16} />
          </Link>
          <Link href="/epaper" onClick={() => setMobileOpen(false)}>
            Digital ePaper
            <ArrowUpRight size={16} />
          </Link>
          {([
            ["/wire", "openWire"],
            ["/stories", "stories"],
            ["/podcasts", "podcasts"],
            ["/#newsletter", "newsletter"],
            ["/contact", "contact"],
            ["/admin", "newsroomAdmin"],
          ] as const).map(([href, label]) => (
            <Link key={href} href={href} target={href === "/contact" ? "_blank" : undefined} rel={href === "/contact" ? "noopener noreferrer" : undefined} onClick={() => setMobileOpen(false)}>
              {t(lang, label)}
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
