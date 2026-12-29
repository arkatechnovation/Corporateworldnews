import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${compact ? "brand-compact" : ""}`}
      aria-label="Corporate World News home"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo/Corporate_World_News_logo.png"
        alt="Corporate World News"
        width={2085}
        height={796}
        className="brand-logo"
      />
    </Link>
  );
}
