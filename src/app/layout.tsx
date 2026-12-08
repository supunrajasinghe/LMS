import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Sinhala } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { appUrl } from "@/lib/app-url";
import { getSite } from "@/lib/settings/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const sinhala = Noto_Sans_Sinhala({
  variable: "--font-sinhala",
  subsets: ["sinhala"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: { default: site.name, template: `%s · ${site.name}` },
    description: site.tagline,
    metadataBase: new URL(appUrl()),
    applicationName: site.name,
    openGraph: { type: "website", siteName: site.name, title: site.name, description: site.tagline, locale: "en_LK" },
    twitter: { card: "summary", title: site.name, description: site.tagline },
  };
}

export const viewport: Viewport = {
  themeColor: "#2b3f9e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${sinhala.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
