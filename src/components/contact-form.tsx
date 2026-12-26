"use client";

import Script from "next/script";
import { useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";

type Captcha = {
  ready: (callback: () => void) => void;
  execute: (key: string, options: { action: string }) => Promise<string>;
};

export function ContactForm({ siteKey }: { siteKey?: string }) {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [captcha, setCaptcha] = useState<Captcha | null>(null);
  const pending = useRef(false);

  function captchaError() {
    setMessage("Google reCAPTCHA could not load. Please reload the page.");
  }

  function prepareCaptcha() {
    const api = (window as Window & { grecaptcha?: Captcha }).grecaptcha;
    if (!api) return captchaError();
    api.ready(() => setCaptcha(api));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending.current || !captcha || !siteKey) return;
    pending.current = true;
    const data = new FormData(e.currentTarget);
    setStatus("loading");
    setMessage("");
    try {
      const token = await captcha.execute(siteKey, { action: "contact_submit" }).catch(() => null);
      if (!token) throw new Error("Verification failed. Please try again.");
      data.set("g-recaptcha-response", token);
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus("success");
      setMessage(result.message);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      pending.current = false;
    }
  }

  if (status === "success") return (
    <div className="newsletter-success">
      <span><Check size={22} /></span>
      <div><strong>Message received.</strong><p>{message}</p></div>
    </div>
  );

  return (
    <form className="contact-form" onSubmit={submit}>
      <label>Your name<input name="name" placeholder="Full name" required minLength={2} maxLength={120} /></label>
      <label>Email address<input name="email" type="email" placeholder="you@company.com" required maxLength={254} /></label>
      <label>What can we help with?
        <select name="subject">
          <option>General enquiry</option>
          <option>Editorial feedback</option>
          <option>Story tip</option>
          <option>Advertising & partnerships</option>
          <option>Subscription support</option>
        </select>
      </label>
      <label>Your message<textarea name="message" placeholder="Tell us a little more…" required minLength={10} maxLength={5000} /></label>
      {siteKey ? (
        <Script
          src={`https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`}
          onReady={prepareCaptcha}
          onError={captchaError}
        />
      ) : <p role="alert">Verification is unavailable. Please try again later.</p>}
      <button className="gold-button" type="submit" disabled={!captcha || status === "loading"}>
        {status === "loading" ? "Sending…" : "Send message"}<ArrowRight size={16} />
      </button>
      {message && <p className="form-error" role="alert">{message}</p>}
    </form>
  );
}
