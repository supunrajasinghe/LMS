import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

/** Public pages only; the student and teacher areas and the APIs stay out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api/"] },
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
