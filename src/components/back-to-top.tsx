"use client";
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
export function BackToTop() { const [visible, setVisible] = useState(false); useEffect(() => { const update = () => setVisible(window.scrollY > 650); window.addEventListener("scroll", update, { passive: true }); return () => window.removeEventListener("scroll", update); }, []); return visible ? <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top"><ArrowUp size={17} /></button> : null; }
