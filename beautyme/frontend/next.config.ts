import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // The Docker image runs the self-contained server.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  outputFileTracingRoot: path.resolve(__dirname),
  // Browsers reach the API through this origin, so no CORS setup is needed and
  // the session cookie belongs to the site itself.
  async rewrites() {
    const api = process.env.API_URL ?? "http://127.0.0.1:8000";
    // Django serves photos only in development. In production a web server does.
    const media = process.env.MEDIA_ORIGIN ?? api;
    return [
      { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*/` },
      { source: "/media/:path*", destination: `${media}/media/:path*` },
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
