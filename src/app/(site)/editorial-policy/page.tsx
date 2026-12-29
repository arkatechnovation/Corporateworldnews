import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "Editorial Policy",
  alternates: { canonical: "/editorial-policy" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="editorial-policy" />;
}
