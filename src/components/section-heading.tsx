import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function SectionHeading({ title, href, label = "View All", eyebrow }: { title: string; href?: string; label?: string; eyebrow?: string }) {
  return <div className="section-heading"><div><span className="section-mark" /><h2>{title}</h2>{eyebrow && <span className="section-eyebrow">{eyebrow}</span>}</div>{href && <Link href={href} className="text-link">{label}<ArrowUpRight size={15} /></Link>}</div>;
}
