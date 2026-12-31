import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Sinhala } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { appUrl } from "@/lib/app-url";
import { getLang } from "@/lib/i18n/server";
import { getLocalSite } from "@/lib/settings/site";
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const sinhala = Noto_Sans_Sinhala({
  variable: "--font-sinhala",
  subsets: ["sinhala"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [site, lang] = await Promise.all([getLocalSite(), getLang()]);
  return {
    title: { default: site.name, template: `%s · ${site.name}` },
    description: site.tagline,
    metadataBase: new URL(appUrl()),
    applicationName: site.name,
    openGraph: { type: "website", siteName: site.name, title: site.name, description: site.tagline, locale: lang === "si" ? "si_LK" : "en_LK" },
    twitter: { card: "summary", title: site.name, description: site.tagline },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script adds .dark before React hydrates: that class may differ from the server's.
    <html lang={await getLang()} className={`${inter.variable} ${sinhala.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
