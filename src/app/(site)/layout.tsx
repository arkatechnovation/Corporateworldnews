import type { ReactNode } from "react";
import { RefreshEdition } from "@/components/refresh-edition";
import { ReaderProvider } from "@/components/reader-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { BackToTop } from "@/components/back-to-top";
import { getCategories, getPublishedArticles } from "@/lib/queries";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [categories, initialStories] = await Promise.all([
    getCategories(),
    getPublishedArticles(25),
  ]);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <ReaderProvider initialStories={initialStories}>
        <RefreshEdition />
        <Header categories={categories} />
        {children}
        <Footer />
        <BackToTop />
      </ReaderProvider>
    </>
  );
}
