import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reader Account",
  alternates: { canonical: "/account" },
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return children;
}
