import Link from "next/link";
import { MATERIAL_TYPE_LABELS, MATERIAL_TYPES, type MaterialType } from "@/models/Material";
import { cn } from "@/lib/utils";

/** Link-based chips (no client JS): `basePath?type=…`, keeping other params. */
export function TypeFilter({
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
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition",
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
      {chip("All", !active, href())}
      {MATERIAL_TYPES.map((t) => chip(MATERIAL_TYPE_LABELS[t], active === t, href(t)))}
    </div>
  );
}
