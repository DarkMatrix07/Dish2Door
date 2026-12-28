import { MessageCircle } from "lucide-react";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";

type Section = {
  title: string;
  body: string[];
  action?: { label: string; href: string };
};

export function LegalPage({
  eyebrow,
  title,
  updated,
  sections
}: {
  eyebrow: string;
  title: string;
  updated: string;
  sections: Section[];
}) {
  return (
    <PageShell>
      <SiteNav />
      <div className="mx-auto max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
        <p className="text-sm font-bold text-brand-deep">{eyebrow}</p>
        <h1 className="rise mt-1 text-[22px] font-extrabold leading-7 tracking-[-0.02em] sm:text-[32px] sm:leading-[38px]">{title}</h1>
        <p className="mt-1 text-sm text-ink-2">Last updated: {updated}</p>
        {sections.map((section) => (
          <section key={section.title} className="reveal mt-6 border-t border-line pt-6">
            <h2 className="text-lg font-extrabold leading-6">{section.title}</h2>
            <div className="mt-2 grid max-w-[68ch] gap-3 text-[15px] leading-6 text-ink-2">{section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
            {section.action ? <a href={section.action.href} target="_blank" rel="noopener noreferrer" className="press mt-4 inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-bold text-surface"><MessageCircle size={18} className="text-gold" />{section.action.label}</a> : null}
          </section>
        ))}
      </div>
      <SiteFooter />
    </PageShell>
  );
}
