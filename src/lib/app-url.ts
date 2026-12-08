/** Public origin of the app, for absolute URLs (metadata, sitemap, PayHere). */
export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:4500").replace(/\/$/, "");
}
