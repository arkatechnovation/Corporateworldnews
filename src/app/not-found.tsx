import Link from "next/link";
import { ArrowRight } from "lucide-react";
export default function NotFound() { return <main id="main-content" className="container not-found"><span className="eyebrow">404 — A STORY NOT YET TOLD</span><h1>Beyond this headline.</h1><p>The page you’re looking for may have moved. There’s plenty more to discover.</p><Link href="/" className="gold-button">Back to the newsroom <ArrowRight size={17} /></Link></main>; }
