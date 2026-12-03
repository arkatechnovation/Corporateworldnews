import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return <Link href="/" className={`brand ${compact ? "brand-compact" : ""}`} aria-label="Corporate News home"><span className="brand-name">CORPORATE<span className="brand-news">NEWS<span className="brand-dot">.</span></span></span><span className="brand-tagline">BUSINESS. BEYOND THE HEADLINES.</span></Link>;
}
