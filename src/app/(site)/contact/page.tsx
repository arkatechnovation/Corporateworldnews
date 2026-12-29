import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "Contact Us",
  alternates: { canonical: "/contact" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="contact" />;
}
