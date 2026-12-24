import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8080";

const nextConfig: NextConfig = {
  // Same-origin API calls keep the refresh cookie first-party and work from phones on the LAN.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
  // Development only: lets phones on the same Wi-Fi load the dev server.
  allowedDevOrigins: ["192.168.*.*"],
  /* config options here */
  // The default bottom-left corner covers the worker bottom navigation.
  devIndicators: { position: "top-right" },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
