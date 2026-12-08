import { BookOpenCheck, ShieldCheck, Smartphone } from "lucide-react";
import { Logo } from "@/components/site/logo";
import { getSite } from "@/lib/settings/site";

const points = [
  { icon: BookOpenCheck, text: "Tutes, papers and lessons for every month you join" },
  { icon: Smartphone, text: "Made for your phone — upload answers straight from the camera" },
  { icon: ShieldCheck, text: "Your marks and payments, private to you" },
];

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const site = await getSite();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="absolute -bottom-32 -left-16 size-96 rounded-full bg-highlight/25 blur-3xl" />
        <div className="relative [&_a]:text-primary-foreground [&_span.grid]:bg-white [&_span.grid]:text-primary">
          <Logo name={site.name} />
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            A/L {site.teacher.subject} with {site.teacher.name}
          </h2>
          <ul className="mt-8 space-y-4">
            {points.map((p) => (
              <li key={p.text} className="flex gap-3 text-primary-foreground/90">
                <p.icon className="mt-0.5 size-5 shrink-0" />
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="lg:hidden">
          <Logo name={site.name} />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
