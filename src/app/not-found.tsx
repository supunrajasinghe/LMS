import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getLang, getSiteT } from "@/lib/i18n/server";

export default async function NotFound() {
  const [lang, t] = await Promise.all([getLang(), getSiteT()]);
  return (
    <div lang={lang} className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-medium text-primary">404</p>
        <h1 className="mt-2 text-2xl font-semibold">{t.notFound.title}</h1>
        <Button asChild className="mt-6"><Link href="/">{t.notFound.back}</Link></Button>
      </div>
    </div>
  );
}
