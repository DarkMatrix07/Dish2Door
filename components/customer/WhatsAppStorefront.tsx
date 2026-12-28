"use client";

import { MapPin, MessageCircle, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CartBar } from "@/components/customer/CartBar";
import { AddControl, Photo, PriceLine, VegMark } from "@/components/customer/DishParts";
import { RememberDetails } from "@/components/customer/RememberDetails";
import { Sheet } from "@/components/customer/Sheet";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";
import { useCampus } from "@/components/customer/useCampus";
import { flyToCart, tapFeedback } from "@/lib/cart-feedback";
import { MAX_LINE_QUANTITY } from "@/lib/cart";
import type { CampusPublic } from "@/lib/customer-campus";
import { forgetStoredIdentity, readStoredIdentity, writeStoredIdentity } from "@/lib/customer-identity";
import { calculateGst, GST_RATE_BPS } from "@/lib/money";
import { formatPaise } from "@/lib/utils";

type ShopItem = {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  discountPercent: number;
  imageUrl: string | null;
  courseId: string;
  sizeLabel: string | null;
  isVeg: boolean | null;
  sizeOrder: number;
};

// Same dish, several rows: one card, with each row as a size. Rows without a size
// label are a single option.
type ShopDish = {
  key: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  courseId: string;
  sizes: ShopItem[];
};

type ShopCombo = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  comboPricePaise: number;
  items: {
    id: string;
    quantity: number;
    menuItem: { id: string; name: string; imageUrl: string | null; pricePaise: number; discountPercent: number; available: boolean };
  }[];
};

type Shop = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  active: boolean;
  acceptingOrders: boolean;
  restrictedToCampusCode: string | null;
  whatsappNumber: string | null;
  courses: { id: string; name: string }[];
  menuItems: ShopItem[];
  combos: ShopCombo[];
};

type CartLine = {
  key: string;
  kind: "item" | "combo";
  id: string;
  name: string;
  imageUrl: string | null;
  unitPricePaise: number;
  quantity: number;
};

const fieldClass =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-white px-4 text-base font-medium outline-none placeholder:text-ink-2/70 focus:border-brand focus:ring-2 focus:ring-brand/20";

function discountedPrice(pricePaise: number, discountPercent: number) {
  return Math.round(pricePaise * (1 - discountPercent / 100));
}

function comboUndiscountedTotal(combo: ShopCombo) {
  return combo.items.reduce((sum, entry) => sum + discountedPrice(entry.menuItem.pricePaise, entry.menuItem.discountPercent) * entry.quantity, 0);
}

// Pizza and Snacks: shops that take the order on WhatsApp and are paid at handover, with
// no Razorpay charge and a cart of their own. `cartPrefix` is the saved cart's name on the
// customer's device, so it must not change.
export function WhatsAppStorefront({ shop, campuses, cartPrefix, searchPlaceholder, itemsWord }: { shop: Shop; campuses: CampusPublic[]; cartPrefix: string; searchPlaceholder: string; itemsWord: string }) {
  const { campus, ready } = useCampus(campuses);
  const campusCode = ready ? campus?.code ?? null : null;
  const allowedHere = campusCode === null ? null : !shop.restrictedToCampusCode || shop.restrictedToCampusCode === campusCode;
  const restrictedCampusName = campuses.find((entry) => entry.code === shop.restrictedToCampusCode)?.name ?? shop.restrictedToCampusCode;

  const [activeCourse, setActiveCourse] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dietaryFilter, setDietaryFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rememberContact, setRememberContact] = useState(false);
  // `opened` is whether the browser allowed window.open after the request. iOS Safari
  // often blocks it, and the shop only sees the order once the customer sends the chat.
  const [result, setResult] = useState<{ trackingCode: string; totalPaise: number; whatsappUrl: string; opened: boolean } | null>(null);
  // Timing is agreed in the WhatsApp thread, so checkout never asks for a slot. Hostel
  // delivery is night-slot only, which this shop does not offer, so pickup is the gate.
  const [customer, setCustomer] = useState({ name: "", email: "", phone: "" });

  useEffect(() => {
    const stored = readStoredIdentity();
    if (!stored) return;
    // After mount, so a saved name never disagrees with the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRememberContact(true);
    setCustomer((current) => ({ ...current, name: stored.name, email: stored.email, phone: stored.phone }));
  }, []);

  const cartStorageKey = `${cartPrefix}_${shop.id}`;
  const cartHydrated = useRef(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(cartStorageKey) ?? "[]");
      if (Array.isArray(saved)) {
        const itemsById = new Map(shop.menuItems.map((item) => [item.id, item]));
        const combosById = new Map(shop.combos.map((combo) => [combo.id, combo]));
        const restored = saved.flatMap((line: Partial<CartLine>): CartLine[] => {
          if (!line || typeof line.id !== "string" || !Number.isInteger(line.quantity) || (line.quantity as number) < 1) return [];
          const quantity = Math.min(line.quantity as number, MAX_LINE_QUANTITY);
          if (line.kind === "combo") {
            const combo = combosById.get(line.id);
            return combo ? [{ key: `combo:${combo.id}`, kind: "combo", id: combo.id, name: combo.name, imageUrl: combo.imageUrl, unitPricePaise: combo.comboPricePaise, quantity }] : [];
          }
          const item = itemsById.get(line.id);
          if (!item) return [];
          const name = item.sizeLabel ? `${item.name} — ${item.sizeLabel}` : item.name;
          return [{ key: `item:${item.id}`, kind: "item", id: item.id, name, imageUrl: item.imageUrl, unitPricePaise: discountedPrice(item.pricePaise, item.discountPercent), quantity }];
        });
        // Read after mount on purpose: the server-rendered page has an empty cart, and
        // restoring during render would mismatch hydration.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (restored.length) setCart(restored);
      }
    } catch {
      // Storage unavailable or corrupt: start with an empty cart.
    }
    cartHydrated.current = true;
  }, [cartStorageKey, shop.menuItems, shop.combos]);

  useEffect(() => {
    if (!cartHydrated.current) return;
    try {
      if (cart.length) window.localStorage.setItem(cartStorageKey, JSON.stringify(cart));
      else window.localStorage.removeItem(cartStorageKey);
    } catch {
      // Private browsing: the cart still works for this visit.
    }
  }, [cart, cartStorageKey]);

  const dishes = useMemo<ShopDish[]>(() => {
    const byKey = new Map<string, ShopItem[]>();
    for (const item of shop.menuItems) {
      const key = `${item.courseId}::${item.name}`;
      const list = byKey.get(key);
      if (list) list.push(item);
      else byKey.set(key, [item]);
    }
    return Array.from(byKey.values()).map((rows) => {
      const sizes = [...rows].sort((a, b) => a.sizeOrder - b.sizeOrder || a.pricePaise - b.pricePaise);
      const [first] = sizes;
      return { key: `${first.courseId}::${first.name}`, name: first.name, description: first.description, imageUrl: first.imageUrl, courseId: first.courseId, sizes };
    });
  }, [shop.menuItems]);

  const availableCourses = shop.courses.filter((course) => dishes.some((dish) => dish.courseId === course.id));

  const visibleDishes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return dishes.filter((dish) => {
      if (activeCourse !== "all" && dish.courseId !== activeCourse) return false;
      if (dietaryFilter === "veg" && !dish.sizes.some((size) => size.isVeg === true)) return false;
      if (dietaryFilter === "nonveg" && !dish.sizes.some((size) => size.isVeg === false)) return false;
      if (query && !`${dish.name} ${dish.description ?? ""}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [activeCourse, dietaryFilter, dishes, searchQuery]);

  const sections = useMemo(() => {
    return availableCourses
      .map((course) => ({ ...course, dishes: visibleDishes.filter((dish) => dish.courseId === course.id) }))
      .filter((section) => section.dishes.length > 0)
      // A section with no photos at all drops the picture area instead of showing blank tiles.
      .map((section) => ({ ...section, hasPhotos: section.dishes.some((dish) => dish.imageUrl) }));
  }, [availableCourses, visibleDishes]);

  const [selectedSizeByDish, setSelectedSizeByDish] = useState<Record<string, string>>({});
  function selectedSizeOf(dish: ShopDish): ShopItem {
    const pickedId = selectedSizeByDish[dish.key];
    return dish.sizes.find((size) => size.id === pickedId) ?? dish.sizes[0];
  }

  function lineQuantity(kind: "item" | "combo", id: string) {
    return cart.find((line) => line.kind === kind && line.id === id)?.quantity ?? 0;
  }

  function addLine(kind: "item" | "combo", id: string, name: string, imageUrl: string | null, unitPricePaise: number, source?: Element | null) {
    if (lineQuantity(kind, id) >= MAX_LINE_QUANTITY) {
      toast.error(`You can order up to ${MAX_LINE_QUANTITY} of one item.`, { id: "line-quantity-cap" });
      return;
    }
    setCart((current) => {
      const key = `${kind}:${id}`;
      const existing = current.find((line) => line.key === key);
      if (existing) return current.map((line) => (line.key === key ? { ...line, quantity: line.quantity + 1 } : line));
      return [...current, { key, kind, id, name, imageUrl, unitPricePaise, quantity: 1 }];
    });
    if (lineQuantity(kind, id) === 0) flyToCart(source ?? null);
    else tapFeedback();
  }

  function adjustLine(kind: "item" | "combo", id: string, delta: number) {
    if (delta > 0 && lineQuantity(kind, id) + delta > MAX_LINE_QUANTITY) {
      toast.error(`You can order up to ${MAX_LINE_QUANTITY} of one item.`, { id: "line-quantity-cap" });
      return;
    }
    const key = `${kind}:${id}`;
    setCart((current) => current.map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line)).filter((line) => line.quantity > 0));
    tapFeedback();
  }

  const totals = useMemo(() => {
    const subtotalPaise = cart.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
    const platformFeePaise = campus?.platformFeePaise ?? 0;
    const taxPaise = calculateGst(subtotalPaise, GST_RATE_BPS);
    return { subtotalPaise, platformFeePaise, taxPaise, totalPaise: subtotalPaise + platformFeePaise + taxPaise };
  }, [cart, campus]);

  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const canFilterDiet = shop.menuItems.length > 0 && shop.menuItems.filter((item) => item.isVeg !== null).length / shop.menuItems.length >= 0.6;

  function validate(): boolean {
    if (!shop.acceptingOrders) { toast.error("This shop isn't taking orders right now."); return false; }
    if (!cart.length) { toast.error("Add something to your order first."); return false; }
    if (!campus) { toast.error("Please choose your campus."); return false; }
    if (customer.name.trim().length < 2) { toast.error("Please enter your name."); return false; }
    if (!/^[6-9]\d{9}$/.test(customer.phone.replace(/\D/g, "").slice(-10))) { toast.error("Enter a valid 10-digit Indian mobile number."); return false; }
    if (customer.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) { toast.error("Enter a valid email address, or leave it blank."); return false; }
    return true;
  }

  async function submitOrder() {
    if (busy || !validate() || !campus) return;
    setBusy(true);
    try {
      const response = await fetch("/api/orders/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            name: customer.name.trim(),
            email: customer.email.trim() || undefined,
            phone: customer.phone.trim(),
            deliveryType: "GATE",
            campusCode: campus.code
          },
          items: cart.map((line) => (line.kind === "combo" ? { comboId: line.id, quantity: line.quantity } : { menuItemId: line.id, quantity: line.quantity }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not place the order");
      writeStoredIdentity({ name: customer.name.trim(), email: customer.email.trim(), phone: customer.phone.trim() }, { remember: rememberContact });
      setCart([]);
      const opened = Boolean(window.open(data.whatsappUrl, "_blank"));
      setResult({ ...data, opened });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not place the order");
    } finally {
      setBusy(false);
    }
  }

  function control(kind: "item" | "combo", id: string, name: string, imageUrl: string | null, unitPricePaise: number, className?: string, soldOut = false) {
    return <AddControl className={className} label={name} soldOut={soldOut} quantity={lineQuantity(kind, id)} onAdd={(source) => addLine(kind, id, name, imageUrl, unitPricePaise, source)} onStep={(delta) => adjustLine(kind, id, delta)} />;
  }

  const chipLook = (on: boolean) => `press inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold ${on ? "border-ink bg-ink text-surface" : "border-line bg-white text-ink-2"}`;
  const clearFilters = () => { setActiveCourse("all"); setDietaryFilter("all"); setSearchQuery(""); };

  return (
    <PageShell>
      <SiteNav campuses={campuses} hideCart />
      <div className="mx-auto max-w-[1200px] px-4 pb-10 sm:px-8">
        <header className="mt-3 flex overflow-hidden rounded-[20px] border-l-4 border-gold bg-ink text-surface">
          <div className="min-w-0 flex-1 p-4 sm:p-6">
            <p className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2 py-0.5 text-xs font-bold"><MessageCircle size={13} /> WhatsApp order</p>
            <h1 className="rise mt-2 text-[22px] font-extrabold leading-7 tracking-[-0.02em] sm:text-[32px] sm:leading-[38px]">{shop.name}</h1>
            <p className="mt-1 max-w-xl text-sm leading-5 text-surface/80">{shop.description ?? "Build your order here, confirm it on WhatsApp, and pay by cash or UPI at your campus gate."}</p>
          </div>
          {shop.imageUrl ? <div className="w-[30%] shrink-0 sm:w-[280px]"><Photo src={shop.imageUrl} alt="" width={280} eager /></div> : null}
        </header>

        {allowedHere === false ? (
          <section className="py-14 text-center">
            <h2 className="text-lg font-extrabold">We&apos;re not delivering here yet</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-ink-2">{shop.name} only delivers to {restrictedCampusName}, and your campus is set to {campus?.name}. You can change your campus at the top of the page.</p>
          </section>
        ) : (
          <>
            <div className="stick sticky top-14 z-30 -mx-4 border-b border-line px-4 pb-2.5 pt-3 sm:-mx-8 sm:px-8">
              <label className="relative block">
                <span className="sr-only">Search {shop.name}</span>
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" />
                <input type="search" enterKeyHint="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={searchPlaceholder} className="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-12 text-base font-medium outline-none placeholder:text-ink-2 focus:border-brand focus:ring-2 focus:ring-brand/20 [&::-webkit-search-cancel-button]:hidden" />
                {searchQuery ? <button type="button" aria-label="Clear search" onClick={() => setSearchQuery("")} className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center text-ink-2"><X size={17} /></button> : null}
              </label>
              {canFilterDiet || availableCourses.length > 1 ? (
                <div className="rail -mx-4 mt-2.5 gap-2 scroll-px-4 px-4 sm:-mx-8 sm:px-8">
                  {canFilterDiet ? (["veg", "nonveg"] as const).map((entry) => <button key={entry} type="button" aria-pressed={dietaryFilter === entry} onClick={() => setDietaryFilter(dietaryFilter === entry ? "all" : entry)} className={chipLook(dietaryFilter === entry)}><VegMark isVeg={entry === "veg"} />{entry === "veg" ? "Veg" : "Non-veg"}</button>) : null}
                  {availableCourses.length > 1 ? [{ id: "all", name: "All" }, ...availableCourses].map((course) => <button key={course.id} type="button" aria-pressed={course.id === activeCourse} onClick={() => setActiveCourse(course.id)} className={chipLook(course.id === activeCourse)}>{course.name}</button>) : null}
                </div>
              ) : null}
            </div>

            <div className="min-h-[60vh]">
              {shop.combos.length && !searchQuery.trim() && activeCourse === "all" && dietaryFilter === "all" ? (
                <section aria-label="Combos" className="pt-6">
                  <h2 className="text-lg font-extrabold leading-6">Combos</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {shop.combos.map((combo) => {
                      const saving = comboUndiscountedTotal(combo) - combo.comboPricePaise;
                      return (
                        <article key={combo.id} className="flex overflow-hidden rounded-[20px] bg-gold">
                          <div className="flex min-w-0 flex-1 flex-col p-4">
                            <p className="text-xs font-bold">{saving > 0 ? `Combo · save ${formatPaise(saving)}` : "Combo"}</p>
                            <h3 className="mt-1 text-lg font-extrabold leading-[22px]">{combo.name}</h3>
                            <p className="mt-1 text-xs font-medium leading-4">{combo.items.map((line) => `${line.quantity}× ${line.menuItem.name}`).join(", ")}</p>
                            <div className="mt-auto flex items-center justify-between gap-2 pt-3"><span className="text-[15px] font-extrabold tabular-nums">{formatPaise(combo.comboPricePaise)}</span>{control("combo", combo.id, combo.name, combo.imageUrl, combo.comboPricePaise, undefined, combo.items.some((line) => !line.menuItem.available))}</div>
                          </div>
                          <div className="relative min-h-[150px] w-[34%] shrink-0 overflow-hidden bg-tint"><div className="drift absolute inset-0"><Photo src={combo.imageUrl ?? combo.items[0]?.menuItem.imageUrl ?? null} alt="" width={160} /></div></div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {sections.map((section) => (
                <section key={section.id} className="pt-6">
                  <h2 className="text-lg font-extrabold leading-6">{section.name} <span className="text-sm font-semibold text-ink-2">({section.dishes.length})</span></h2>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {section.dishes.map((dish) => {
                      const selected = selectedSizeOf(dish);
                      const cartName = selected.sizeLabel ? `${dish.name} — ${selected.sizeLabel}` : dish.name;
                      const imageUrl = selected.imageUrl ?? dish.imageUrl;
                      return (
                        <article key={dish.key} className="reveal group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
                          {section.hasPhotos ? <div className="zoom aspect-[4/3] w-full overflow-hidden bg-tint"><Photo src={imageUrl} alt="" width={280} /></div> : null}
                          <div className="flex flex-1 flex-col gap-1 p-2.5">
                            <h3 className="flex items-start gap-1.5 text-[15px] font-bold leading-5"><span className="mt-[3px] empty:hidden"><VegMark isVeg={selected.isVeg} /></span>{dish.name}</h3>
                            {dish.description ? <p className="line-clamp-2 text-xs leading-4 text-ink-2">{dish.description}</p> : null}
                            {dish.sizes.length > 1 ? (
                              <div role="group" aria-label={`Size for ${dish.name}`} className="mt-1 flex flex-wrap gap-1">
                                {dish.sizes.map((size) => <button key={size.id} type="button" aria-pressed={size.id === selected.id} onClick={() => setSelectedSizeByDish((current) => ({ ...current, [dish.key]: size.id }))} className={`press min-h-9 flex-auto rounded-lg border px-1.5 text-xs font-bold ${size.id === selected.id ? "border-ink bg-tint text-ink" : "border-line text-ink-2"}`}>{size.sizeLabel ?? "Regular"}</button>)}
                              </div>
                            ) : null}
                            <div className="mt-auto pt-1.5"><PriceLine pricePaise={selected.pricePaise} discountPercent={selected.discountPercent} /></div>
                            <div className="pt-1.5">{control("item", selected.id, cartName, imageUrl, discountedPrice(selected.pricePaise, selected.discountPercent), "w-full")}</div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}

              {!sections.length && !(shop.combos.length && !shop.menuItems.length) ? (
                <div className="py-14 text-center">
                  <h2 className="text-lg font-extrabold">{shop.menuItems.length ? "Nothing matches" : "This menu is being prepared"}</h2>
                  {shop.menuItems.length ? <button type="button" onClick={clearFilters} className="press mt-4 h-11 rounded-xl bg-ink px-5 text-sm font-bold text-surface">Show all {itemsWord}</button> : <p className="mt-1 text-sm text-ink-2">Please check back soon.</p>}
                </div>
              ) : null}
            </div>
            <CartBar count={itemCount} totalPaise={totals.subtotalPaise} hidden={checkoutOpen} onOpen={() => setCheckoutOpen(true)} />
          </>
        )}
      </div>
      <SiteFooter barSpace="pb-28" />

      <Sheet open={checkoutOpen} onClose={() => { setCheckoutOpen(false); setResult(null); }} label="Your order">
        {result ? (
          <div className="px-4 pb-5 pt-6 text-center sm:px-6">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold"><MessageCircle size={24} /></span>
            <h2 className="mt-4 text-[22px] font-extrabold leading-7">{result.opened ? "Almost done" : "One last step"}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-2">{result.opened ? "Tap Send in WhatsApp. The shop receives your order only when that message is sent." : "Your order is saved. The shop only receives it when you send it on WhatsApp."}</p>
            <p className="mt-2 text-sm font-semibold">Tracking code <span className="font-mono font-bold">{result.trackingCode}</span> · {formatPaise(result.totalPaise)}, paid at handover</p>
            <a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="press mt-6 flex h-14 items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-extrabold text-surface"><MessageCircle size={18} className="text-gold" /> {result.opened ? "Open WhatsApp again" : "Send order on WhatsApp"}</a>
            <button type="button" onClick={() => { setResult(null); setCheckoutOpen(false); }} className="press mt-2 h-12 w-full rounded-xl text-sm font-bold text-ink-2">Done</button>
          </div>
        ) : (
          <form className="px-4 pb-5 pt-2 sm:px-6" onSubmit={(event) => { event.preventDefault(); void submitOrder(); }}>
            <h2 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em]">Your order</h2>
            {cart.length ? (
              <ul className="mt-2">
                {cart.map((line) => (
                  <li key={line.key} className="flex items-center gap-3 border-b border-line py-3">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-tint"><Photo src={line.imageUrl} alt="" width={48} /></span>
                    <span className="min-w-0 flex-1 text-sm font-bold leading-5">{line.name}<span className="block text-xs font-semibold tabular-nums text-ink-2">{formatPaise(line.unitPricePaise * line.quantity)}</span></span>
                    <AddControl quantity={line.quantity} label={line.name} onAdd={() => undefined} onStep={(delta) => adjustLine(line.kind, line.id, delta)} />
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-ink-2">Your order is empty. Close this and add something.</p>}

            <p className="mt-4 flex items-start gap-2.5 rounded-xl bg-tint p-3 text-sm"><MapPin size={18} className="mt-0.5 shrink-0 text-brand" /><span><b className="block">Pickup at {campus ? `${campus.name} gate` : "your campus gate"}</b>We&apos;ll agree the time with you on WhatsApp.</span></p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-bold">Full name<input className={fieldClass} autoComplete="name" value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} /></label>
              <label className="text-sm font-bold">Phone number<input className={fieldClass} inputMode="tel" autoComplete="tel" value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} placeholder="10-digit number" /></label>
              <label className="text-sm font-bold sm:col-span-2">Email (optional)<input className={fieldClass} type="email" autoComplete="email" value={customer.email} onChange={(event) => setCustomer({ ...customer, email: event.target.value })} /></label>
            </div>
            <div className="mt-3"><RememberDetails checked={rememberContact} onChange={(checked) => { setRememberContact(checked); if (!checked) forgetStoredIdentity(); }} /></div>

            <dl className="mt-4 grid gap-1.5 text-sm [&>div]:flex [&>div]:justify-between [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-ink-2">
              <div><dt>Items</dt><dd>{formatPaise(totals.subtotalPaise)}</dd></div>
              <div><dt>GST (5%)</dt><dd>{formatPaise(totals.taxPaise)}</dd></div>
              <div><dt>Platform fee</dt><dd>{formatPaise(totals.platformFeePaise)}</dd></div>
              <div className="border-t border-line pt-2 text-[15px] font-extrabold"><dt className="!text-ink">Pay at handover</dt><dd className="!font-extrabold">{formatPaise(totals.totalPaise)}</dd></div>
            </dl>
            <button type="submit" disabled={busy || !cart.length} className="press mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-extrabold text-surface disabled:bg-off disabled:text-ink-2"><MessageCircle size={18} className="text-gold" /> {busy ? "Saving your order…" : "Order on WhatsApp"}</button>
          </form>
        )}
      </Sheet>
    </PageShell>
  );
}
