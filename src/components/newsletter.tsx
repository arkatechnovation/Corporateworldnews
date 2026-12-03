"use client";
import { useState } from "react";
import { ArrowRight, Check, Mail } from "lucide-react";

export function Newsletter({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  async function subscribe(e: React.FormEvent) { e.preventDefault(); setStatus("loading"); try { const response = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, source: compact ? "premium" : "newsletter" }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Please try again."); setStatus("success"); setMessage(data.message); localStorage.setItem("cn-newsletter", email); } catch (error) { setStatus("error"); setMessage(error instanceof Error ? error.message : "Unable to subscribe. Please try again."); } }
  if (status === "success") return <div className="newsletter-success" role="status"><span><Check size={22} /></span><div><strong>You’re on the list.</strong><p>{message}</p></div></div>;
  return <form className={`newsletter-form ${compact ? "newsletter-compact" : ""}`} onSubmit={subscribe}><div className="newsletter-input"><Mail size={18} /><input type="email" required placeholder="Enter your email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="gold-button" disabled={status === "loading"} type="submit">{status === "loading" ? "Subscribing…" : "Subscribe"}<ArrowRight size={17} /></button></div><p className={status === "error" ? "form-error" : "newsletter-note"}>{status === "error" ? message : "The intelligence you need. No noise. Unsubscribe anytime."}</p></form>;
}

export function NewsletterSection() { return <section className="newsletter-section" id="newsletter"><div className="container newsletter-inner"><div className="newsletter-copy"><span className="eyebrow">THE CORPORATE NEWS BRIEFING</span><h2>Stay Informed. <span>Stay Ahead.</span></h2><p>Get the latest corporate developments, business intelligence and financial insights delivered directly to your inbox.</p></div><Newsletter /></div></section>; }
