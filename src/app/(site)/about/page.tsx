import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "About the Publication",
  alternates: { canonical: "/about" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="about" />;
}
