import Link from "next/link";
import { getSiteT } from "@/lib/i18n/server";
import { MATERIAL_TYPES, type MaterialType } from "@/models/Material";
import { cn } from "@/lib/utils";

/** Link-based chips (no client JS): `basePath?type=…`, keeping other params. */
export async function TypeFilter({
  basePath,
  active,
  params = {},
  hash,
}: {
  basePath: string;
  active?: MaterialType;
  params?: Record<string, string | undefined>;
  hash?: string;
}) {
  const t = (await getSiteT()).materials;
  const href = (type?: MaterialType) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "type") sp.set(k, v);
    if (type) sp.set("type", type);
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
  };
  const chip = (label: string, isActive: boolean, to: string) => (
    <Link
      key={label}
      href={to}
      scroll={false}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition",
        isActive
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {chip(t.all, !active, href())}
      {MATERIAL_TYPES.map((type) => chip(t.types[type], active === type, href(type)))}
    </div>
  );
}
