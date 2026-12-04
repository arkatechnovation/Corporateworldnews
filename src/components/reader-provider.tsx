"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { X, Search, ArrowRight, Check, Bookmark, UserRound, Mail, Sparkles } from "lucide-react";
import type { PublicArticle } from "@/lib/types";
import { storyHref } from "@/lib/utils";
import { Newsletter } from "@/components/newsletter";

type ReaderProfile = {
  id?: number;
  name: string;
  email: string;
  tier: "free" | "premium";
  edition: "India" | "Global";
};

import type { SiteLang } from "@/lib/i18n";

export type ReadingTheme = "light" | "sepia" | "dark";

type ReaderContextType = {
  openSearch: () => void;
  openSubscribe: () => void;
  openAccount: () => void;
  saved: string[];
  toggleSaved: (slug: string) => void;
  edition: string;
  setEdition: (edition: string) => void;
  theme: ReadingTheme;
  setTheme: (theme: ReadingTheme) => void;
  lang: SiteLang;
  setLang: (lang: SiteLang) => void;
  reader: ReaderProfile | null;
};

const ReaderContext = createContext<ReaderContextType | null>(null);

export function useReader() {
  const context = useContext(ReaderContext);
  if (!context) throw new Error("ReaderProvider is required");
  return context;
}

export function ReaderProvider({
  children,
  initialStories = [],
}: {
  children: ReactNode;
  initialStories?: PublicArticle[];
}) {
  const [dialog, setDialog] = useState<"search" | "subscribe" | "account" | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicArticle[]>([]);
  const [searching, setSearching] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [edition, setEdition] = useState("India");
  const [theme, setThemeState] = useState<ReadingTheme>("light");
  const [lang, setLangState] = useState<SiteLang>("en");
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [reader, setReader] = useState<ReaderProfile | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrateReader() {
      try {
        const localSaved = JSON.parse(localStorage.getItem("cn-saved") || "[]");
        const localEdition = localStorage.getItem("cn-edition") || "India";
        const localTheme = (localStorage.getItem("cn-theme") as ReadingTheme) || "light";
        const localLang = (localStorage.getItem("cn-lang") as SiteLang) || "en";
        if (active && Array.isArray(localSaved)) setSaved(localSaved);
        if (active && localEdition) setEdition(localEdition);
        if (active && ["light", "sepia", "dark"].includes(localTheme)) {
          setThemeState(localTheme);
          document.documentElement.setAttribute("data-theme", localTheme);
        }
        if (active && (localLang === "en" || localLang === "hi")) {
          setLangState(localLang);
          document.documentElement.lang = localLang;
        }

        const res = await fetch("/api/reader/auth", { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          if (data.reader) {
            setReader(data.reader);
            setEdition(data.reader.edition || localEdition);
            if (Array.isArray(data.savedSlugs)) {
              setSaved(data.savedSlugs);
            }
          }
        }
      } catch {
        // guest fallback
      }
    }
    void hydrateReader();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDialog("search");
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => {
      active = false;
      document.removeEventListener("keydown", shortcut);
    };
  }, []);

  useEffect(() => {
    if (dialog !== "search") return;
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=6`);
        if (res.ok && active) {
          const data = await res.json();
          setSearchResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // silent
      } finally {
        if (active) setSearching(false);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dialog, query]);

  useEffect(() => {
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const modal = document.querySelector<HTMLElement>(".dialog");
      (modal?.querySelector<HTMLElement>("input") || modal?.querySelector<HTMLElement>("button, a"))?.focus();
    }, 30);
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDialog(null);
      if (e.key === "Tab") {
        const nodes = Array.from(
          document.querySelectorAll<HTMLElement>(".dialog button, .dialog a, .dialog input, .dialog select")
        ).filter((node) => !node.hasAttribute("disabled"));
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", listener);
      document.body.style.overflow = old;
      previous?.focus();
    };
  }, [dialog]);

  async function toggleSaved(slug: string) {
    setSaved((prev) => {
      const adding = !prev.includes(slug);
      const next = adding ? [...prev, slug] : prev.filter((s) => s !== slug);
      try {
        localStorage.setItem("cn-saved", JSON.stringify(next));
      } catch {}
      if (adding && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: "CACHE_ARTICLE",
          url: `/article/${slug}`,
        });
      }
      return next;
    });

    if (reader) {
      try {
        const res = await fetch("/api/reader/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.slugs)) setSaved(data.slugs);
        }
      } catch {}
    }
  }

  async function updateEdition(value: string) {
    setEdition(value);
    try {
      localStorage.setItem("cn-edition", value);
    } catch {}
    if (reader) {
      await fetch("/api/reader/auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ edition: value }),
      }).catch(() => {});
    }
  }

  function updateTheme(nextTheme: ReadingTheme) {
    setThemeState(nextTheme);
    try {
      localStorage.setItem("cn-theme", nextTheme);
    } catch {}
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", nextTheme);
    }
  }

  function updateLang(nextLang: SiteLang) {
    setLangState(nextLang);
    try {
      localStorage.setItem("cn-lang", nextLang);
    } catch {}
    if (typeof document !== "undefined") {
      document.documentElement.lang = nextLang;
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/reader/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: authMode, name, email, password, edition }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed.");
      setReader(data.reader);
      if (Array.isArray(data.savedSlugs)) setSaved(data.savedSlugs);
      setPassword("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to continue.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOutReader() {
    await fetch("/api/reader/auth", { method: "DELETE" }).catch(() => {});
    setReader(null);
  }

  async function toggleDemoPremium() {
    if (!reader) return;
    const nextTier = reader.tier === "premium" ? "free" : "premium";
    const res = await fetch("/api/reader/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier: nextTier }),
    });
    if (res.ok) {
      const data = await res.json();
      setReader(data.reader);
    }
  }

  const savedArticles = initialStories.filter((a) => saved.includes(a.slug));

  return (
    <ReaderContext.Provider
      value={{
        openSearch: () => setDialog("search"),
        openSubscribe: () => setDialog("subscribe"),
        openAccount: () => setDialog("account"),
        saved,
        toggleSaved,
        edition,
        setEdition: updateEdition,
        theme,
        setTheme: updateTheme,
        lang,
        setLang: updateLang,
        reader,
      }}
    >
      {children}
      {dialog && (
        <div className="dialog-backdrop" onClick={() => setDialog(null)}>
          <section
            className={`dialog dialog-${dialog}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog === "search"
                ? "Search Corporate News"
                : dialog === "subscribe"
                ? "Subscribe to Corporate News"
                : "Reader account"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="dialog-close icon-button"
              onClick={() => setDialog(null)}
              aria-label="Close dialog"
            >
              <X size={22} />
            </button>

            {dialog === "search" && (
              <>
                <span className="eyebrow">FIND YOUR PERSPECTIVE</span>
                <h2>What’s on your mind?</h2>
                <form action="/search">
                  <div className="search-field">
                    <Search size={22} />
                    <input
                      autoFocus
                      placeholder="Search news, companies, topics…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      name="q"
                      aria-label="Search news"
                    />
                    <button type="submit" aria-label="Search">
                      <ArrowRight size={22} />
                    </button>
                  </div>
                </form>
                <div className="search-suggestions">
                  <span className="small-label">
                    {query.trim() ? (searching ? "SEARCHING ARCHIVES…" : "MATCHING STORIES") : "TRENDING SEARCHES"}
                  </span>
                  {!query.trim() ? (
                    <div className="topic-chips">
                      {["Artificial Intelligence", "Markets", "RBI", "Startups", "Tata Motors", "Energy"].map(
                        (topic) => (
                          <button key={topic} onClick={() => setQuery(topic)}>
                            {topic}
                          </button>
                        )
                      )}
                    </div>
                  ) : searchResults.length ? (
                    searchResults.map((article) => (
                      <Link
                        key={article.slug}
                        href={storyHref(article)}
                        onClick={() => setDialog(null)}
                      >
                        <span>{article.categoryShort}</span>
                        <strong>{article.title}</strong>
                        <ArrowRight size={16} />
                      </Link>
                    ))
                  ) : !searching ? (
                    <p>No stories found. Try a company, sector or broader topic.</p>
                  ) : null}
                </div>
                <Link
                  className="text-link"
                  href={`/search?q=${encodeURIComponent(query)}`}
                  onClick={() => setDialog(null)}
                >
                  Explore all stories <ArrowRight size={16} />
                </Link>
              </>
            )}

            {dialog === "subscribe" && (
              <>
                <span className="premium-symbol">
                  <Sparkles size={25} />
                </span>
                <span className="eyebrow">CORPORATE NEWS PREMIUM</span>
                <h2>
                  A deeper perspective.
                  <br />A smarter advantage.
                </h2>
                <p>
                  Go beyond the headlines with exclusive reporting, expert analysis and the stories that shape business.
                </p>
                <div className="subscription-benefits">
                  <span>
                    <Check size={17} /> Unlimited access to premium stories
                  </span>
                  <span>
                    <Check size={17} /> The daily intelligence briefing
                  </span>
                  <span>
                    <Check size={17} /> Exclusive interviews, market tools and daily ePaper
                  </span>
                </div>
                <Newsletter compact />
                <p className="dialog-note">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setDialog("account")}
                    style={{ textDecoration: "underline", color: "var(--gold-dark)" }}
                  >
                    Sign in or manage membership
                  </button>
                </p>
              </>
            )}

            {dialog === "account" && (
              <>
                <span className="premium-symbol">
                  <UserRound size={25} />
                </span>
                <span className="eyebrow">YOUR READER ACCOUNT</span>
                <h2>
                  {reader
                    ? `Welcome, ${reader.name.split(" ")[0]}.`
                    : "Good journalism.\nA personal perspective."}
                </h2>
                {reader ? (
                  <>
                    <p>
                      Signed in as <strong>{reader.email}</strong> · Membership:{" "}
                      <strong>{reader.tier.toUpperCase()}</strong>
                    </p>
                    <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
                      <button className="gold-button" type="button" onClick={toggleDemoPremium}>
                        {reader.tier === "premium" ? "Switch to Free Tier" : "Activate Premium Trial"}
                      </button>
                      <Link
                        href="/account"
                        className="outline-button"
                        onClick={() => setDialog(null)}
                      >
                        Open Account Hub
                      </Link>
                    </div>
                    <div className="saved-stories">
                      <span className="small-label">
                        <Bookmark size={14} /> SAVED STORIES ({saved.length})
                      </span>
                      {savedArticles.length ? (
                        savedArticles.map((article) => (
                          <Link
                            href={storyHref(article)}
                            key={article.slug}
                            onClick={() => setDialog(null)}
                          >
                            {article.title}
                            <ArrowRight size={16} />
                          </Link>
                        ))
                      ) : saved.length ? (
                        saved.map((slug) => (
                          <Link href={`/article/${slug}`} key={slug} onClick={() => setDialog(null)}>
                            {slug}
                            <ArrowRight size={16} />
                          </Link>
                        ))
                      ) : (
                        <p>Save a story using the bookmark icon on any article.</p>
                      )}
                    </div>
                    <button className="outline-button" onClick={signOutReader}>
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                      <button
                        type="button"
                        className={authMode === "register" ? "gold-button" : "outline-button"}
                        onClick={() => {
                          setAuthMode("register");
                          setAuthError("");
                        }}
                      >
                        Create Account
                      </button>
                      <button
                        type="button"
                        className={authMode === "login" ? "gold-button" : "outline-button"}
                        onClick={() => {
                          setAuthMode("login");
                          setAuthError("");
                        }}
                      >
                        Sign In
                      </button>
                    </div>
                    <form className="reader-form" onSubmit={submitAuth}>
                      {authMode === "register" && (
                        <label>
                          Your name
                          <input
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Full name"
                          />
                        </label>
                      )}
                      <label>
                        Email address
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@company.com"
                        />
                      </label>
                      <label>
                        Password
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                        />
                      </label>
                      {authError && <p className="form-error">{authError}</p>}
                      <button className="gold-button" disabled={authBusy} type="submit">
                        {authBusy
                          ? "Please wait…"
                          : authMode === "register"
                          ? "Create Reader Account"
                          : "Sign In"}
                        <ArrowRight size={17} />
                      </button>
                    </form>
                    <p className="dialog-note">
                      <Mail size={13} /> Syncs your saved stories and membership across devices.
                    </p>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </ReaderContext.Provider>
  );
}
