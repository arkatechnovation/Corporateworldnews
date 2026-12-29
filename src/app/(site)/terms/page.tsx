import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "Terms & Conditions",
  alternates: { canonical: "/terms" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="terms" />;
}
