"use client";

import { ArrowLeft, ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { CartBar } from "@/components/customer/CartBar";
import { ContactNumber } from "@/components/customer/ContactNumber";
import { ComboCard } from "@/components/customer/ComboCard";
import { DishCard, DishRow, Photo } from "@/components/customer/DishParts";
import { DishSheet } from "@/components/customer/DishSheet";
import { SearchHint } from "@/components/customer/SearchHint";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";
import { useCart } from "@/components/customer/useCart";
import type { CampusPublic } from "@/lib/customer-campus";
import { kitchenTransitionName, rememberKitchen } from "@/lib/kitchen-preview";
import { summariseCategories } from "@/lib/menu-categories";
import { comboCartLine, dishCartLine, type StoreCombo, type StoreDish, type StoreKitchen } from "@/lib/storefront-types";

const MAX_RESULTS = 60;
// A row of two or three circles looks broken, so the category row waits for four.
const MIN_CATEGORIES = 4;
const MIN_RAIL = 3;

type Props = {
  kitchens: StoreKitchen[];
  dishes: StoreDish[];
  trendingIds: string[];
  valueIds: string[];
  combos: StoreCombo[];
  campuses: CampusPublic[];
  // Set while the admin has switched ordering off: menus stay browsable, nothing can be added.
  closed: { message: string; contact: string } | null;
};

export function HomeStore({ kitchens, dishes, trendingIds, valueIds, combos, campuses, closed }: Props) {
  const router = useRouter();
  const cart = useCart();
  const { add, step } = cart;
  // The open category lives in the URL, so the phone's Back button closes it.
  const params = useSearchParams();
  const categoryKey = params.get("category");
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLowerCase());
  const [openDish, setOpenDish] = useState<StoreDish | null>(null);

  const byId = useMemo(() => new Map(dishes.map((dish) => [dish.id, dish])), [dishes]);
  const pick = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const trending = pick(trendingIds);
  const value = pick(valueIds);
  const categories = useMemo(() => summariseCategories(dishes), [dishes]);
  const hints = useMemo(() => categories.map((entry) => entry.label.toLowerCase()), [categories]);
  const category = categories.find((entry) => entry.key === categoryKey) ?? null;

  const results = useMemo(() => {
    if (!search && !category) return [];
    return dishes
      .filter((dish) => (search
        ? `${dish.name} ${dish.kitchenName} ${dish.description ?? ""}`.toLowerCase().includes(search)
        : dish.category === category?.key))
      .sort((a, b) => Number(b.available) - Number(a.available))
      .slice(0, MAX_RESULTS);
  }, [dishes, search, category]);

  const isClosed = closed !== null;
  const onAdd = useCallback((dish: StoreDish, source: Element) => add(dishCartLine(dish), source), [add]);
  const onStep = useCallback((dish: StoreDish, delta: number) => step(dish.id, delta), [step]);
  const onOpen = useCallback((dish: StoreDish) => setOpenDish(dish), []);
  const actions = { onAdd, onStep, onOpen, closed: isClosed };
  const listing = Boolean(search) || category !== null;

  function rail(title: string, items: StoreDish[]) {
    if (items.length < MIN_RAIL) return null;
    return (
      <section aria-label={title} className="reveal">
        <h2 className="text-lg font-extrabold leading-6">{title}</h2>
        <div className="rail -mx-4 mt-3 gap-3 scroll-px-4 px-4 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8">
          {items.map((dish) => <DishCard key={dish.id} dish={dish} quantity={cart.quantityOf(dish.id)} {...actions} />)}
        </div>
      </section>
    );
  }

  return (
    <PageShell>
      <SiteNav campuses={campuses} />
      <div className="mx-auto max-w-[1200px] px-4 pb-10 sm:px-8">
        <h1 className="sr-only">Order food on campus with Dish2Door</h1>
        <div className="stick sticky top-14 z-30 -mx-4 px-4 py-3 sm:-mx-8 sm:px-8">
          <label className="relative block">
            <span className="sr-only">Search dishes and kitchens</span>
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" />
            <input type="search" enterKeyHint="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search dishes and kitchens" className="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-12 text-base font-medium outline-none placeholder:text-ink-2 focus:border-brand focus:ring-2 focus:ring-brand/20 [&::-webkit-search-cancel-button]:hidden" />
            {query ? null : <SearchHint words={hints} />}
            {query ? <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center text-ink-2"><X size={17} /></button> : null}
          </label>
        </div>

        {listing ? (
          <section key={category?.key ?? "search"} aria-label="Results" className="rise min-h-[70vh] max-w-3xl">
            <div className="flex items-center gap-1">
              {category && !search ? <button type="button" aria-label="Back to all food" onClick={() => router.push("/", { scroll: false })} className="press -ml-3 grid h-11 w-11 place-items-center rounded-full hover:bg-tint"><ArrowLeft size={20} /></button> : null}
              <h2 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em]" aria-live="polite">{search ? (results.length ? `Results for “${query.trim()}”` : `Nothing matches “${query.trim()}”`) : category?.label}</h2>
            </div>
            {results.length
              ? results.map((dish) => <DishRow key={dish.id} dish={dish} quantity={cart.quantityOf(dish.id)} showKitchen {...actions} />)
              : <p className="mt-2 text-sm text-ink-2">Try a shorter word, like “rice” or “paneer”.</p>}
          </section>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
            {closed ? (
              <section className="rounded-xl border border-line bg-tint p-4">
                <h2 className="text-lg font-extrabold leading-6">Orders are closed for today</h2>
                <p className="mt-1 text-sm">{closed.message} You can still look through the menus.</p>
                <p className="mt-2 text-sm font-bold">Contact: <ContactNumber value={closed.contact} /></p>
              </section>
            ) : null}

            {combos.length ? (
              <section aria-label="Combo offers" className="rise">
                <div className="rail -mx-4 gap-3 scroll-px-4 px-4 sm:-mx-8 sm:scroll-px-8 sm:px-8">
                  {combos.map((combo, index) => <ComboCard key={combo.id} combo={combo} showKitchen drift eager={index === 0} closed={isClosed} quantity={cart.quantityOf(`combo:${combo.id}`)} onAdd={(source) => add(comboCartLine(combo), source)} onStep={(delta) => step(`combo:${combo.id}`, delta)} className="w-[88%] max-w-[400px]" />)}
                </div>
              </section>
            ) : null}

            {categories.length >= MIN_CATEGORIES ? (
              <section aria-label="Food categories">
                <h2 className="text-lg font-extrabold leading-6">What are you craving?</h2>
                <div className="rail -mx-4 mt-3 gap-4 scroll-px-4 px-4 sm:-mx-8 sm:gap-6 sm:scroll-px-8 sm:px-8">
                  {categories.map((entry, index) => (
                    <Link key={entry.key} href={`/?category=${entry.key}`} className="press flex w-[76px] flex-col items-center gap-2 text-center sm:w-[92px]">
                      <span style={{ animationDelay: `${80 + Math.min(index, 7) * 45}ms` }} className="pop h-[72px] w-[72px] overflow-hidden rounded-full border border-line bg-tint sm:h-[88px] sm:w-[88px]"><Photo src={entry.imageUrl} alt="" width={88} eager={index < 4} /></span>
                      <span className="text-xs font-bold leading-4">{entry.label}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {rail("Popular on campus", trending)}

            <section aria-label="Kitchens" id="kitchens">
              <h2 className="text-lg font-extrabold leading-6">Kitchens</h2>
              {kitchens.length ? (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {kitchens.map((kitchen) => (
                    <li key={kitchen.id} className="reveal">
                      <Link href={`/kitchen/${kitchen.id}`} transitionTypes={["nav-forward"]} onClick={() => rememberKitchen(kitchen)} className="press group flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-card hover:border-ink">
                        <ViewTransition name={kitchenTransitionName(kitchen.id)} share="morph" default="none"><span className="block h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-tint"><Photo src={kitchen.imageUrl} alt="" width={88} /></span></ViewTransition>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold leading-5">{kitchen.name}</span>
                          {kitchen.courseNames.length ? <span className="mt-0.5 line-clamp-2 text-xs font-semibold leading-4 text-ink-2">{kitchen.courseNames.slice(0, 3).join(", ")}</span> : null}
                          <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-2">
                            {kitchen.dishCount} {kitchen.dishCount === 1 ? "dish" : "dishes"}
                            {kitchen.maxDiscountPercent > 0 ? <span className="rounded-md bg-gold px-1.5 font-extrabold leading-[18px] text-ink">Up to {kitchen.maxDiscountPercent}% off</span> : null}
                          </span>
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-ink-2 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-ink-2">No kitchens are open yet. Please check back soon.</p>}
            </section>

            {rail("Good food under ₹150", value)}

          </div>
        )}
      </div>
      <DishSheet dish={openDish} quantity={openDish ? cart.quantityOf(openDish.id) : 0} closed={isClosed} linkKitchen onClose={() => setOpenDish(null)} onAdd={onAdd} onStep={onStep} />
      <CartBar href="/cart" count={cart.count} totalPaise={cart.totalPaise} hidden={openDish !== null || isClosed} />
      <SiteFooter barSpace="pb-28" />
    </PageShell>
  );
}
