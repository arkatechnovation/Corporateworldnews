import Link from "next/link";
import { ContactPageView } from "@/components/contact-page-view";
import { informationPages, resolvePage } from "@/lib/pages";
import { getStaticPagesMap } from "@/lib/queries";

type Slug = keyof typeof informationPages;

export async function PublicationPage({ slug }: { slug: Slug }) {
  const saved = (await getStaticPagesMap())[slug];
  const page = saved ? resolvePage(saved) : informationPages[slug];

  if (slug === "contact") {
    return (
      <ContactPageView
        eyebrow={page.eyebrow}
        title={page.title}
        introduction={page.introduction}
        sections={page.sections}
        siteKey={process.env.GOOGLE_SITE_KEY || process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY}
      />
    );
  }

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">{page.eyebrow.toUpperCase()}</span>
        <h1>{page.title}</h1>
        <p>{page.introduction}</p>
      </div>
      <div className="publication-article">
        <div className="info-content">
          {page.sections.map(item => (
            <section key={item.title}>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </section>
          ))}
          {slug === "advertise" ? (
            <p>Email <a href="mailto:info@corporateworldnews.net">info@corporateworldnews.net</a> or select Advertising &amp; partnerships on our <Link href="/contact" target="_blank" rel="noopener noreferrer">contact form</Link>.</p>
          ) : (
            <Link className="text-link" href="/contact" target="_blank" rel="noopener noreferrer">Contact Us</Link>
          )}
        </div>
      </div>
    </main>
  );
}