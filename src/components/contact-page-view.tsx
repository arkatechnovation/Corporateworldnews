import Link from "next/link";
import { ArrowUpRight, ChevronRight, Mail, MapPin, Megaphone, Newspaper, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact-form";

interface ContactSection {
  title: string;
  text: string;
}

export function ContactPageView({
  eyebrow,
  title,
  introduction,
  sections,
  siteKey,
}: {
  eyebrow: string;
  title: string;
  introduction: string;
  sections: ContactSection[];
  siteKey?: string;
}) {
  const address = process.env.CONTACT_ADDRESS?.trim() || "Rayos Business Park, Sector 63, Noida, Uttar Pradesh";
  const phone = process.env.CONTACT_PHONE?.trim();
  const mapSearchUrl =
    "https://www.google.com/maps/search/?api=1&query=Rayos+Business+Park";

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <span>Contact Us</span>
        </div>
        <span className="eyebrow">{eyebrow.toUpperCase()}</span>
        <h1>{title}</h1>
        <p>{introduction}</p>
      </div>

      <section className="contact-channels" aria-label="Contact channels">
        <div className="contact-channel-card">
          <span className="contact-channel-icon" aria-hidden="true">
            <Newspaper size={18} />
          </span>
          <span className="eyebrow">NEWSROOM &amp; CORRECTIONS</span>
          <h2>Editorial Desk</h2>
          <p>News tips, press releases, right-of-reply statements, and factual correction requests.</p>
          <a href="mailto:info@corporateworldnews.net" className="contact-channel-link">
            <Mail size={14} /> info@corporateworldnews.net
          </a>
        </div>

        <div className="contact-channel-card">
          <span className="contact-channel-icon" aria-hidden="true">
            <Megaphone size={18} />
          </span>
          <span className="eyebrow">ADVERTISING &amp; BRANDS</span>
          <h2>Partnerships</h2>
          <p>Display sponsorships, executive roundtables, and corporate media collaborations.</p>
          <a href="mailto:info@corporateworldnews.net" className="contact-channel-link">
            <Mail size={14} /> info@corporateworldnews.net
          </a>
        </div>

        <div className="contact-channel-card">
          <span className="contact-channel-icon" aria-hidden="true">
            <MapPin size={18} />
          </span>
          <span className="eyebrow">OFFICE LOCATION</span>
          <h2>Visit Our Bureau</h2>
          <p>{address}</p>
          {phone && (
            <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="contact-channel-link">
              <Phone size={14} /> {phone}
            </a>
          )}
          <a
            href={mapSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="contact-channel-link"
          >
            Open in Google Maps <ArrowUpRight size={14} />
          </a>
        </div>
      </section>

      <section className="contact-main-grid">
        <div className="contact-form-card">
          <div className="contact-card-head">
            <span className="eyebrow">DIRECT MESSAGE</span>
            <h2>Send a message to our team</h2>
            <p>
              Select a topic below so your message routes directly to the right desk. We typically respond within one business day.
            </p>
          </div>
          <ContactForm siteKey={siteKey} />
        </div>

        <div className="contact-right-col">
          <div className="contact-map-card">
            <div className="contact-map-head">
              <div>
                <span className="eyebrow">FIND US ON THE MAP</span>
                <h3>Rayos Business Park</h3>
              </div>
              <a
                href={mapSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                Directions <ArrowUpRight size={14} />
              </a>
            </div>
            <div className="contact-map-frame">
              <iframe
                title="Rayos Business Park — Corporate World News Office"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d4181.921693804827!2d77.381165!3d28.617279000000003!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390cef48face59fb%3A0xb285ac69a1e3299b!2sRayos%20Business%20Park!5e1!3m2!1sen!2sin!4v1798528969438!5m2!1sen!2sin"
                width="600"
                height="450"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>

          {sections.length > 0 && (
            <div className="contact-notes-card">
              {sections.map((item) => (
                <section key={item.title} className="contact-note-item">
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
