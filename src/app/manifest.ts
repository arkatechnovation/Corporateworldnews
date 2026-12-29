import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Corporate World News",
    short_name: "Corporate News",
    description: "Business, Markets, Policy & Corporate Intelligence.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#d9a760",
    icons: [
      {
        src: "/logo/favicon.jpeg",
        sizes: "any",
        type: "image/jpeg",
      },
    ],
  };
}
