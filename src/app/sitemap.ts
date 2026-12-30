import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";
import { studentApp } from "@/lib/student-app";

/** What the owner has published is known when the server runs, not when it is built. */
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/materials`, changeFrequency: "weekly", priority: 0.8 },
    ...(studentApp().apkUrl ? [{ url: `${base}/app`, changeFrequency: "monthly" as const, priority: 0.6 }] : []),
    { url: `${base}/register`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/login`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
