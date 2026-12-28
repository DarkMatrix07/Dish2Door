"use client";

import { ArrowLeft, Check, ChevronDown, MapPin, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet } from "@/components/customer/Sheet";
import { useCampus } from "@/components/customer/useCampus";
import { useCart } from "@/components/customer/useCart";
import { writeStoredCampus, type CampusPublic } from "@/lib/customer-campus";

const SHOPS = [
  { href: "/", label: "Kitchens" },
  { href: "/pizza", label: "Pizza" },
  { href: "/snacks", label: "Snacks" }
];

// Tabs slide the way they sit: right for a later tab, left for an earlier one.
const towards = (index: number, current: number) => [index > current ? "nav-forward" : "nav-back"];

// Phone tabs. The loading screen draws them too, so the dark tab glides across at once
// instead of vanishing while the next shop loads.
export function ShopTabs({ pathname }: { pathname: string }) {
  const current = SHOPS.findIndex((shop) => shop.href === pathname);
  if (current < 0) return null;
  return (
    <nav aria-label="Shops" className="mx-auto grid max-w-[1200px] grid-cols-3 gap-1 px-4 pt-3 md:hidden">
      {SHOPS.map((shop, index) => (
        <Link key={shop.href} href={shop.href} transitionTypes={towards(index, current)} aria-current={index === current ? "page" : undefined} style={index === current ? { viewTransitionName: "shop-tab" } : undefined} className={`press grid h-11 place-items-center rounded-lg text-sm font-bold ${index === current ? "bg-ink text-surface" : "bg-tint text-ink-2"}`}>{shop.label}</Link>
      ))}
    </nav>
  );
}

const NO_CAMPUSES: CampusPublic[] = [];

// The header on every customer page. `back` swaps the logo for a back arrow on phones.
// The WhatsApp shops hide the cart button: they keep their own cart.
export function SiteNav({ campuses = NO_CAMPUSES, back, hideCart = false }: { campuses?: CampusPublic[]; back?: { href: string; label: string }; hideCart?: boolean }) {
  const pathname = usePathname();
  const { campus, chosen, ready } = useCampus(campuses);
  const { count } = useCart();
  const [picking, setPicking] = useState(false);
  const shopIndex = SHOPS.findIndex((shop) => shop.href === pathname);

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-40 border-b border-line bg-page text-ink">
        <nav aria-label="Primary navigation" className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 sm:px-8">
          {back ? <Link href={back.href} transitionTypes={["nav-back"]} aria-label={back.label} className="press -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-tint sm:hidden"><ArrowLeft size={20} /></Link> : null}
          <Link href="/" transitionTypes={["nav-back"]} aria-label="Dish2Door home" className={`flex h-11 shrink-0 items-center gap-2 ${back ? "max-sm:hidden" : ""}`}>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-gold"><ShoppingBag size={16} strokeWidth={2.4} /></span>
            <span className={`text-lg font-extrabold tracking-[-0.02em] ${campuses.length ? "max-[360px]:hidden" : ""}`}>Dish2Door</span>
          </Link>

          {campus && campuses.length > 1 ? (
            <button type="button" onClick={() => setPicking(true)} aria-haspopup="dialog" className="press flex h-11 min-w-0 items-center gap-1.5 rounded-full px-2 text-sm font-bold hover:bg-tint">
              <MapPin size={16} className="shrink-0 text-brand" />
              <span className="truncate">{ready && !chosen ? "Set campus" : campus.name}</span>
              <ChevronDown size={15} className="shrink-0 text-ink-2" />
            </button>
          ) : campus ? (
            <span className="flex min-w-0 items-center gap-1.5 px-2 text-sm font-bold"><MapPin size={16} className="shrink-0 text-brand" /><span className="truncate">{campus.name}</span></span>
          ) : null}

          <div className="ml-auto flex items-center gap-1">
            <div className="hidden items-center gap-1 md:flex">
              {SHOPS.map((shop, index) => (
                <Link key={shop.href} href={shop.href} transitionTypes={towards(index, shopIndex)} aria-current={pathname === shop.href ? "page" : undefined} className={`flex h-10 items-center rounded-full px-4 text-sm font-bold transition-colors ${pathname === shop.href ? "bg-ink text-surface" : "text-ink-2 hover:bg-tint hover:text-ink"}`}>{shop.label}</Link>
              ))}
            </div>
            {hideCart ? null : (
              <Link href="/cart" transitionTypes={["nav-forward"]} data-cart-target="" aria-label={count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"} className="press relative -mr-2 grid h-11 w-11 place-items-center rounded-full hover:bg-tint">
                <ShoppingBag size={20} />
                {count ? <span key={count} className="pop absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[11px] font-extrabold tabular-nums">{count}</span> : null}
              </Link>
            )}
          </div>
        </nav>
      </header>

      <ShopTabs pathname={pathname} />

      <Sheet open={picking} onClose={() => setPicking(false)} label="Choose your campus">
        <div className="px-4 pb-5 pt-2">
          <h2 className="text-lg font-extrabold leading-6">Where are you ordering for?</h2>
          <p className="mt-1 text-sm text-ink-2">This sets your pickup gate and fees.</p>
          <ul className="mt-4 grid gap-2">
            {campuses.map((entry) => {
              const picked = chosen && entry.code === campus?.code;
              return (
                <li key={entry.code}>
                  <button type="button" aria-pressed={picked} onClick={() => { writeStoredCampus(entry.code); setPicking(false); }} className={`press flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 text-left text-[15px] font-bold ${picked ? "border-ink bg-ink text-surface" : "border-line bg-white hover:border-ink"}`}>
                    <MapPin size={18} className={picked ? "text-gold" : "text-brand"} />
                    <span className="flex-1">{entry.name}</span>
                    {picked ? <Check size={18} className="text-gold" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </Sheet>
    </>
  );
}
