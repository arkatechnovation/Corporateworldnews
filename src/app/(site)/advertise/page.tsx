import { PublicationPage } from "@/components/publication-page";

export const metadata = {
  title: "Advertise With Us",
  alternates: { canonical: "/advertise" },
};
export const revalidate = 60;

export default function Page() {
  return <PublicationPage slug="advertise" />;
}
