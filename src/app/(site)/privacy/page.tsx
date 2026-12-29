import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="privacy" />;
}
