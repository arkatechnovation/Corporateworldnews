import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { informationPages, resolvePage } from "@/lib/pages";
import { getStaticPagesMap } from "@/lib/queries";

type Slug = keyof typeof informationPages;

export async function PublicationPage({ slug }: { slug: Slug }) {
  const saved = (await getStaticPagesMap())[slug];
  const page = saved ? resolvePage(saved) : informationPages[slug];
  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">{page.eyebrow.toUpperCase()}</span>
        <h1>{page.title}</h1>
        <p>{page.introduction}</p>
      </div>
      <div className={slug === "contact" ? "info-layout" : "publication-article"}>
        {slug === "contact" && <ContactDetails />}
        <div className="info-content">
          {page.sections.map(item => (
            <section key={item.title}>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </section>
          ))}
          {slug === "contact" ? (
            <>
              <h2>Send a message</h2>
              <ContactForm siteKey={process.env.GOOGLE_SITE_KEY || process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY} />
            </>
          ) : slug === "advertise" ? (
            <p>Email <a href="mailto:info@corporateworldnews.net">info@corporateworldnews.net</a> or select Advertising &amp; partnerships on our <Link href="/contact" target="_blank" rel="noopener noreferrer">contact form</Link>.</p>
          ) : (
            <Link className="text-link" href="/contact" target="_blank" rel="noopener noreferrer">Contact Us</Link>
          )}
        </div>
      </div>
    </main>
  );
}

function ContactDetails() {
  const address = process.env.CONTACT_ADDRESS?.trim();
  const phone = process.env.CONTACT_PHONE?.trim();
  const location = encodeURIComponent(address || "India");
  return (
    <aside className="info-content contact-details">
      <h2>Contact details</h2>
      <p>Newsroom and corrections<br />
        <a href="mailto:info@corporateworldnews.net">info@corporateworldnews.net</a>
      </p>
      <p>Advertising and partnerships<br />
        <a href="mailto:info@corporateworldnews.net">info@corporateworldnews.net</a>
      </p>
      {phone && <p>Phone<br /><a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a></p>}
      {address && <address>{address}</address>}
      <iframe
        title={address ? "Corporate News office location" : "Map of India"}
        src={`https://www.google.com/maps?q=${location}&output=embed`}
        width="100%" height="300" loading="lazy" style={{ border: 0 }}
        referrerPolicy="no-referrer-when-downgrade"
      />
      {address && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${location}`} target="_blank" rel="noopener noreferrer">
          Open in Google Maps
        </a>
      )}
    </aside>
  );
}