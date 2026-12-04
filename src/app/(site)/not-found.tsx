import Link from "next/link";
export default function NotFound() {
  return (
    <main className="container not-found" id="main-content">
      <span className="eyebrow">404 · PAGE NOT FOUND</span>
      <h1>Beyond this page.</h1>
      <p>The story or section you are looking for may have moved or is not available.</p>
      <Link href="/" className="gold-button">
        Return to Corporate News
      </Link>
    </main>
  );
}
