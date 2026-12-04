import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  async rewrites() {
    return [{ source: "/fonts/:path*", destination: "https://www.arkatechnovation.com/fonts/:path*" }];
  },
};

export default nextConfig;
