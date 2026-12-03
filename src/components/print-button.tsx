"use client";
import { Printer } from "lucide-react";
export function PrintButton() { return <button className="gold-button print-button" onClick={() => window.print()}><Printer size={16} /> Print / Save as PDF</button>; }
