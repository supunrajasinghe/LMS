import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosted on a VPS via Dokploy (plan 0001 D-6): a standalone server bundle.
  output: "standalone",
  // The end-to-end tests run a second dev server with its own build folder (D-36).
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
