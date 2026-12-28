"use client";

import { ArrowRight, ListFilter, Search, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CartBar } from "@/components/customer/CartBar";
import { ComboCard } from "@/components/customer/ComboCard";
import { AddControl, DishRow, VegMark } from "@/components/customer/DishParts";
import { DishSheet } from "@/components/customer/DishSheet";
import { KitchenHero } from "@/components/customer/KitchenHero";
import { Sheet } from "@/components/customer/Sheet";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";
import { linePricePaise, useCart } from "@/components/customer/useCart";
import type { CampusPublic } from "@/lib/customer-campus";
import type { KitchenMenu as Kitchen } from "@/lib/storefront";
import { comboCartLine, dishCartLine, type StoreDish } from "@/lib/storefront-types";
import { formatPaise } from "@/lib/utils";

type Diet = "all" | "veg" | "nonveg";

// Below this share of labelled dishes, a veg filter would quietly hide food that may
// well be vegetarian, so it is not offered.
const DIET_FILTER_MIN_SHARE = 0.6;

export function KitchenMenu({ kitchen, campuses, closed }: { kitchen: Kitchen; campuses: CampusPublic[]; closed: boolean }) {
  const cart = useCart();
  const { add, step } = cart;
  const [query, setQuery] = useState("");
  const [diet, setDiet] = useState<Diet>("all");
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDish, setOpenDish] = useState<StoreDish | null>(null);
  const chips = useRef<HTMLDivElement | null>(null);
  // A jump picks its own course. The last ones are too short to reach the top, so the
  // observer must not overrule the choice while the page settles.
  const jumpedAt = useRef(0);

  const labelled = kitchen.dishes.filter((dish) => dish.isVeg !== null).length;
  const canFilterDiet = kitchen.dishes.length > 0 && labelled / kitchen.dishes.length >= DIET_FILTER_MIN_SHARE;
  const search = query.trim().toLowerCase();
  const filtering = Boolean(search) || diet !== "all";

  const sections = useMemo(() => {
    const visible = kitchen.dishes.filter((dish) =>
      (diet === "all" || dish.isVeg === (diet === "veg")) &&
      (!search || `${dish.name} ${dish.description ?? ""}`.toLowerCase().includes(search)));
    return kitchen.courses
      .map((course) => ({ id: course.id, name: course.name, dishes: visible.filter((dish) => dish.courseId === course.id) }))
      .filter((section) => section.dishes.length);
  }, [kitchen, diet, search]);

  const showCombos = !filtering && kitchen.combos.length > 0;
  const jumps = useMemo(() => [
    ...(showCombos ? [{ id: "combos", name: "Combos", count: kitchen.combos.length }] : []),
    ...sections.map((section) => ({ id: section.id, name: section.name, count: section.dishes.length }))
  ], [showCombos, kitchen.combos.length, sections]);
  const current = jumps.some((jump) => jump.id === active) ? active : jumps[0]?.id ?? "";

  // Highlights the course under the sticky bar. An observer, not a scroll listener, so
  // scrolling does no work of its own.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (performance.now() - jumpedAt.current < 400) return;
      const entering = entries.find((entry) => entry.isIntersecting);
      if (entering) setActive((entering.target as HTMLElement).dataset.section ?? "");
    }, { rootMargin: "-190px 0px -70% 0px" });
    document.querySelectorAll("[data-section]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [jumps]);

  // Keeps the highlighted chip in view inside its own row; never scrolls the page.
  useEffect(() => {
    const strip = chips.current;
    const chip = strip?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(current)}"]`);
    // At the top of the menu the row rests at its start, so the veg filters stay visible.
    if (strip && chip) strip.scrollTo({ left: current === jumps[0]?.id ? 0 : chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [current, jumps]);

  function jumpTo(id: string) {
    setMenuOpen(false);
    // After the sheet has given scrolling back to the page.
    window.setTimeout(() => { jumpedAt.current = performance.now(); document.getElementById(`section-${id}`)?.scrollIntoView(); setActive(id); }, menuOpen ? 60 : 0);
  }

  const onAdd = useCallback((dish: StoreDish, source: Element) => add(dishCartLine(dish), source), [add]);
  const onStep = useCallback((dish: StoreDish, delta: number) => step(dish.id, delta), [step]);
  const onOpen = useCallback((dish: StoreDish) => setOpenDish(dish), []);
  const chipLook = (on: boolean) => `press inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold ${on ? "border-ink bg-ink text-surface" : "border-line bg-white text-ink-2"}`;

  return (
    <PageShell>
      <SiteNav campuses={campuses} back={{ href: "/", label: "All kitchens" }} />
      <div className="mx-auto max-w-[1200px] px-4 pb-10 sm:px-8">
        <KitchenHero id={kitchen.id} name={kitchen.name} description={kitchen.description} imageUrl={kitchen.imageUrl} large />
        {closed ? <p className="mt-3 rounded-xl border border-line bg-tint px-4 py-3 text-sm font-bold">Orders are closed for today. You can still look through the menu.</p> : null}

        <div className="stick sticky top-14 z-30 -mx-4 border-b border-line px-4 pb-2.5 pt-3 sm:-mx-8 sm:px-8">
          <label className="relative block">
            <span className="sr-only">Search {kitchen.name}</span>
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" />
            <input type="search" enterKeyHint="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this menu" className="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-12 text-base font-medium outline-none placeholder:text-ink-2 focus:border-brand focus:ring-2 focus:ring-brand/20 [&::-webkit-search-cancel-button]:hidden" />
            {query ? <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center text-ink-2"><X size={17} /></button> : null}
          </label>
          <div ref={chips} className="rail relative -mx-4 mt-2.5 gap-2 scroll-px-4 px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
            {canFilterDiet ? (["veg", "nonveg"] as const).map((entry) => (
              <button key={entry} type="button" aria-pressed={diet === entry} onClick={() => setDiet(diet === entry ? "all" : entry)} className={chipLook(diet === entry)}><VegMark isVeg={entry === "veg"} />{entry === "veg" ? "Veg" : "Non-veg"}</button>
            )) : null}
            {jumps.map((jump) => <button key={jump.id} data-chip={jump.id} type="button" aria-current={jump.id === current ? "true" : undefined} onClick={() => jumpTo(jump.id)} className={`${chipLook(jump.id === current)} lg:hidden`}>{jump.name}</button>)}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[200px_minmax(0,1fr)_300px]">
          <nav aria-label="Courses" className="hidden lg:block">
            <ul className="sticky top-[190px] grid gap-1 pt-6">
              {jumps.map((jump) => <li key={jump.id}><button type="button" aria-current={jump.id === current ? "true" : undefined} onClick={() => jumpTo(jump.id)} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-bold ${jump.id === current ? "bg-tint text-ink" : "text-ink-2 hover:bg-tint"}`}>{jump.name}<span className="text-xs font-semibold tabular-nums">{jump.count}</span></button></li>)}
            </ul>
          </nav>

          <div className="min-h-[70vh] min-w-0">
            {showCombos ? (
              <section id="section-combos" data-section="combos" className="scroll-mt-[180px] pt-6">
                <h2 className="text-lg font-extrabold leading-6">Combos</h2>
                <div className="mt-3 grid gap-3">
                  {kitchen.combos.map((combo) => <ComboCard key={combo.id} combo={combo} closed={closed} quantity={cart.quantityOf(`combo:${combo.id}`)} onAdd={(source) => add(comboCartLine(combo), source)} onStep={(delta) => step(`combo:${combo.id}`, delta)} />)}
                </div>
              </section>
            ) : null}
            {sections.map((section) => (
              <section key={section.id} id={`section-${section.id}`} data-section={section.id} className="scroll-mt-[180px] pt-6 [content-visibility:auto]" style={{ containIntrinsicSize: `auto ${48 + section.dishes.length * 155}px` }}>
                <h2 className="text-lg font-extrabold leading-6">{section.name} <span className="text-sm font-semibold text-ink-2">({section.dishes.length})</span></h2>
                {section.dishes.map((dish) => <DishRow key={dish.id} dish={dish} quantity={cart.quantityOf(dish.id)} closed={closed} onAdd={onAdd} onStep={onStep} onOpen={onOpen} />)}
              </section>
            ))}
            {!sections.length && !showCombos ? (
              <div className="py-12 text-center">
                <h2 className="text-lg font-extrabold">{filtering ? "No matching dishes" : "This menu is being prepared"}</h2>
                {filtering ? <button type="button" onClick={() => { setQuery(""); setDiet("all"); }} className="press mt-4 h-11 rounded-xl bg-ink px-5 text-sm font-bold text-surface">Show the full menu</button> : <p className="mt-1 text-sm text-ink-2">Please check back soon.</p>}
              </div>
            ) : null}
          </div>

          <aside aria-label="Your cart" className="hidden lg:block">
            <div className="sticky top-[190px] mt-6 rounded-xl border border-line bg-white p-4 shadow-card">
              <h2 className="text-lg font-extrabold leading-6">Your cart</h2>
              {cart.lines.length ? (
                <>
                  <p className="text-xs font-semibold text-ink-2">From {cart.lines[0].restaurantName}</p>
                  <ul className="mt-2 max-h-[40vh] overflow-y-auto">
                    {cart.lines.map((line) => (
                      <li key={line.id} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
                        <span className="min-w-0 text-sm font-bold leading-5">{line.name}<span className="block text-xs font-semibold tabular-nums text-ink-2">{formatPaise(linePricePaise(line) * line.quantity)}</span></span>
                        <AddControl className="w-[92px] shrink-0" quantity={line.quantity} label={line.name} onAdd={() => undefined} onStep={(delta) => step(line.id, delta)} />
                      </li>
                    ))}
                  </ul>
                  <Link href="/cart" transitionTypes={["nav-forward"]} data-cart-target="" className="press mt-3 flex h-12 items-center justify-between rounded-xl bg-ink px-4 text-sm font-extrabold text-surface"><span className="tabular-nums">{formatPaise(cart.totalPaise)}</span><span className="flex items-center gap-2 text-gold">Checkout <ArrowRight size={16} /></span></Link>
                </>
              ) : <p className="mt-1 text-sm text-ink-2">Dishes you add will show up here.</p>}
            </div>
          </aside>
        </div>
      </div>

      {jumps.length > 2 ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
          <button type="button" aria-haspopup="dialog" onClick={() => setMenuOpen(true)} className={`pointer-events-auto flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-extrabold shadow-float transition-transform duration-[240ms] ease-out-soft ${cart.count > 0 && !closed ? "-translate-y-[68px]" : ""}`}><ListFilter size={16} /> Menu</button>
        </div>
      ) : null}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Menu sections">
        <div className="px-4 pb-4 pt-2">
          <h2 className="text-lg font-extrabold leading-6">Menu</h2>
          <ul className="mt-2">{jumps.map((jump) => <li key={jump.id}><button type="button" onClick={() => jumpTo(jump.id)} className={`flex min-h-12 w-full items-center justify-between border-b border-line text-left text-[15px] ${jump.id === current ? "font-extrabold" : "font-semibold text-ink-2"}`}>{jump.name}<span className="tabular-nums">{jump.count}</span></button></li>)}</ul>
        </div>
      </Sheet>
      <DishSheet dish={openDish} quantity={openDish ? cart.quantityOf(openDish.id) : 0} closed={closed} onClose={() => setOpenDish(null)} onAdd={onAdd} onStep={onStep} />
      <CartBar href="/cart" count={cart.count} totalPaise={cart.totalPaise} hidden={openDish !== null || menuOpen || closed} className="lg:hidden" />
      <SiteFooter barSpace="pb-28 lg:pb-6" />
    </PageShell>
  );
}
