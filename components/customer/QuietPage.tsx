import { UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";

// One short message and a way onward: closed shops, coming soon, not found.
export function QuietPage({ title, body, closed = false, children }: { title: string; body: React.ReactNode; closed?: boolean; children?: React.ReactNode }) {
  return (
    <PageShell className="flex flex-col">
      <SiteNav />
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <span className="bob grid h-14 w-14 place-items-center rounded-full bg-tint text-brand"><UtensilsCrossed size={22} aria-hidden="true" /></span>
        {closed ? <span className="mt-4 rounded-md bg-off px-2 py-0.5 text-xs font-bold text-ink-2">Closed</span> : null}
        <h1 className="rise mt-4 text-[22px] font-extrabold leading-7 tracking-[-0.02em]">{title}</h1>
        <div className="mt-2 text-sm leading-6 text-ink-2">{body}</div>
        {children ?? <Link href="/" transitionTypes={["nav-back"]} className="press mt-6 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-sm font-bold text-surface">Browse kitchens</Link>}
      </section>
      <SiteFooter />
    </PageShell>
  );
}
