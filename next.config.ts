import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosted on a VPS via Dokploy (plan 0001 D-6): a standalone server bundle.
  output: "standalone",
  // Off on purpose (plan 0001 D-7): almost every page reads the session, and
  // Cache Components would demand Suspense around each of those reads.
  cacheComponents: false,
  turbopack: {
    // This repo sits inside a parent folder that has its own lockfile.
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
