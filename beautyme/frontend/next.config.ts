import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Browsers reach the API through this origin, so no CORS setup is needed and
  // the session cookie belongs to the site itself.
  async rewrites() {
    const api = process.env.API_URL ?? "http://127.0.0.1:8000";
    return [
      { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*/` },
      { source: "/media/:path*", destination: `${api}/media/:path*` },
    ];
  },
  // Signed-in pages must not be framed by another site and clicked through.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }] }];
  },
  turbopack: {
    // The parent repository has its own lockfile; pin the root to this app.
    root: path.resolve(__dirname),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default withNextIntl(nextConfig);
