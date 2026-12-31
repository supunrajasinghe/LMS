import { Search } from "lucide-react";
import type { Metadata } from "next";
import { MaterialGrid } from "@/components/materials/material-card";
import { TypeFilter } from "@/components/materials/type-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
      <p className="mt-1 text-muted-foreground">{t.body}</p>

      <form className="mt-6 flex flex-col gap-2 sm:flex-row" action="/materials">
        {type && <input type="hidden" name="type" value={type} />}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder={t.searchPh} aria-label={t.searchPh} className="h-11 bg-card pl-9" />
        </div>
        <select
          name="year"
          defaultValue={year ?? ""}
          aria-label={t.year}
          className="h-11 rounded-md border bg-card px-3 text-sm"
        >
          <option value="">{t.allYears}</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <Button type="submit" className="h-11 px-6">{t.search}</Button>
      </form>

      <div className="mb-5 mt-5">
        <TypeFilter basePath="/materials" active={type} params={{ year, q }} />
      </div>
      <MaterialGrid materials={materials} />
    </div>
  );
}
