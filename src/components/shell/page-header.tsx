export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight [&:lang(si)]:leading-normal">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/** A few numbers side by side, in one card. */
export function Stats({ items }: { items: { label: string; value: string | number; hint?: string }[] }) {
  return (
    <dl className="grid auto-cols-fr grid-flow-col divide-x rounded-2xl border bg-card py-4">
      {items.map((s) => (
        <div key={s.label} className="flex min-w-0 flex-col px-2.5 sm:px-5">
          <dt className="text-xs text-muted-foreground sm:text-sm">{s.label}</dt>
          <dd className="mt-1 whitespace-nowrap text-base font-bold tabular-nums sm:text-2xl">{s.value}</dd>
          {s.hint && <dd className="mt-0.5 text-xs text-muted-foreground">{s.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
