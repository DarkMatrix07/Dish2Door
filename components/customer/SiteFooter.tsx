import Link from "next/link";

const legalLinks = [
  { href: "/privacy-policy", label: "Privacy" },
  { href: "/terms-and-conditions", label: "Terms" },
  { href: "/cancellation-refund-policy", label: "Cancellation and refund" },
  { href: "/contact", label: "Contact" }
];

// `barSpace` keeps the last lines clear of the bar fixed to the bottom of the screen.
export function SiteFooter({ barSpace = "" }: { barSpace?: "" | "pb-28" | "pb-28 lg:pb-6" }) {
  return (
    <footer className="border-t border-line">
      <div className={`mx-auto flex max-w-[1200px] flex-col gap-3 px-4 pt-6 text-sm text-ink-2 sm:px-8 md:flex-row md:items-center md:justify-between ${barSpace || "pb-6"}`}>
        <p><span className="font-extrabold text-ink">Dish2Door</span> · Good food from campus kitchens.</p>
        <nav className="-mx-1 flex flex-wrap gap-x-4" aria-label="Legal and support">
          {legalLinks.map((link) => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center px-1 font-semibold hover:text-brand-deep">{link.label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
