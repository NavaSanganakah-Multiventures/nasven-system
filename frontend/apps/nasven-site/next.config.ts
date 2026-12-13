import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Deployed as a Cloudflare Worker (OpenNext). A static export cannot be
  // packaged by the adapter, and the VPS no longer serves any frontend.
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  transpilePackages: ["motion"],
  images: {
    unoptimized: true,
  },
  // Baseline security headers (audit 2026-12-13: this app previously sent
  // none). Matches the account/admin pattern.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
  // www.nasven.com is the canonical host (the Worker custom domain). The apex
  // still reaches this Worker through its legacy route, so redirect it here
  // instead of rendering the same page on two hostnames.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "nasven.com" }],
        destination: "https://www.nasven.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
