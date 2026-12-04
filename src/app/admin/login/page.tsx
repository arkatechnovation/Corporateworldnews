"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@corporatenews.in");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed.");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-login-wrap">
      <div className="admin-login-card">
        <span className="eyebrow">CORPORATE NEWS · INTERNAL</span>
        <h1 style={{ fontSize: 32, margin: "8px 0 8px" }}>Newsroom Terminal</h1>
        <p style={{ fontSize: 12, color: "#666", marginBottom: 22 }}>
          Sign in with your editorial staff credentials to manage stories, frontpage curation, live blogs and markets.
        </p>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
          <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 6 }}>
            Staff Email
            <input
              className="admin-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 6 }}>
            Password
            <input
              className="admin-input"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter staff password"
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="gold-button" type="submit" disabled={busy}>
            <Lock size={14} /> {busy ? "Signing in…" : "Enter Newsroom"} <ArrowRight size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
