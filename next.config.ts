import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/fonts/:path*", destination: "https://www.arkatechnovation.com/fonts/:path*" }];
  },
};

export default nextConfig;
