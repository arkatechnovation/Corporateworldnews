"use client";
import { useEffect, useState } from "react";
export function ReadingProgress() { const [progress, setProgress] = useState(0); useEffect(() => { const update = () => { const total = document.documentElement.scrollHeight - window.innerHeight; setProgress(total > 0 ? (window.scrollY / total) * 100 : 0); }; window.addEventListener("scroll", update, { passive: true }); update(); return () => window.removeEventListener("scroll", update); }, []); return <div className="reading-progress" style={{ width: `${progress}%` }} aria-hidden="true" />; }
