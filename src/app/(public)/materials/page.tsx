import { Search, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MaterialGrid } from "@/components/materials/material-card";
import { TypeFilter } from "@/components/materials/type-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { getSiteT } from "@/lib/i18n/server";
import { listPublicMaterialYears, listPublicMaterials, parseMaterialType } from "@/lib/materials/public";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).materials.title };
}

export default async function MaterialsPage({ searchParams }: PageProps<"/materials">) {
  const sp = await searchParams;
  const type = parseMaterialType(sp.type);
  const year = typeof sp.year === "string" ? sp.year : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const [materials, years, { materials: t }] = await Promise.all([
    listPublicMaterials({ type, year, q, limit: 120 }),
    listPublicMaterialYears(),
    getSiteT(),
  ]);

  return (
    <>
      <section className="bg-hero text-hero-foreground">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <h1 className="text-3xl font-bold tracking-tight [&:lang(si)]:text-2xl [&:lang(si)]:leading-normal">{t.title}</h1>
          <p className="mt-1 text-hero-foreground/85">{t.body}</p>
          <form className="mt-5 grid grid-cols-2 gap-2 sm:flex" action="/materials">
            {type && <input type="hidden" name="type" value={type} />}
            <div className="relative col-span-2 text-foreground sm:flex-1">
              <Search className="absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" type="search" defaultValue={q} placeholder={t.searchPh} aria-label={t.searchPh} className="h-12 border-transparent bg-card pl-11 dark:bg-card" />
            </div>
            <NativeSelect name="year" defaultValue={year ?? ""} aria-label={t.year} className="h-12 border-transparent bg-card text-foreground sm:w-40 dark:bg-card">
              <option value="">{t.allYears}</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </NativeSelect>
            <Button type="submit" variant="cta" className="h-12 px-6 text-base">{t.search}</Button>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-5">
          <TypeFilter basePath="/materials" active={type} params={{ year, q }} />
        </div>
        {(q || year) && (
          <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-medium">{[q && `“${q}”`, year].filter(Boolean).join(" · ")}</span>
            <Link href={type ? `/materials?type=${type}` : "/materials"} className="inline-flex items-center gap-1 py-1 font-medium text-primary hover:underline"><X className="size-4" /> {t.clear}</Link>
          </p>
        )}
        <MaterialGrid materials={materials} searching={Boolean(q || year)} />
      </div>
    </>
  );
}
