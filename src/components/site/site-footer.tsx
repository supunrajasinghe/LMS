import Link from "next/link";
import { getSite } from "@/lib/settings/site";
import { studentApp } from "@/lib/student-app";
import { Logo } from "./logo";

export async function SiteFooter() {
  const site = await getSite();
  return (
    <footer className="mt-auto border-t border-border/70 bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo name={site.name} />
          <p className="max-w-sm text-sm text-muted-foreground">{site.tagline}</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Learn</p>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/materials">Free materials</Link></li>
            <li><Link className="hover:text-foreground" href="/#schedule">Class schedule</Link></li>
            {studentApp().apkUrl && <li><Link className="hover:text-foreground" href="/app">Student app</Link></li>}
            <li><Link className="hover:text-foreground" href="/register">Join a class</Link></li>
          </ul>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Contact</p>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><a className="hover:text-foreground" href={`tel:${site.contact.phone.replace(/\s/g, "")}`}>{site.contact.phone}</a></li>
            {site.contact.whatsapp && (
              <li><a className="hover:text-foreground" href={`https://wa.me/${site.contact.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a></li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {site.name}
      </div>
    </footer>
  );
}
