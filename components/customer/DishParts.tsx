"use client";

import { Minus, Plus, UtensilsCrossed } from "lucide-react";
import { memo } from "react";
import { FadeImage } from "@/components/customer/FadeImage";
import { sizedImage } from "@/lib/image-size";
import type { StoreDish } from "@/lib/storefront-types";
import { formatPaise } from "@/lib/utils";

// The square-with-dot mark Indian menus use. Drawn only when the kitchen has labelled
// the dish, so food we know nothing about never looks vegetarian.
export function VegMark({ isVeg }: { isVeg: boolean | null }) {
  if (isVeg === null) return null;
  return (
    <span role="img" aria-label={isVeg ? "Vegetarian" : "Non-vegetarian"} className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px] bg-white ${isVeg ? "border-veg" : "border-nonveg"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${isVeg ? "bg-veg" : "bg-nonveg"}`} />
    </span>
  );
}

// Fills its parent, which sets the size. A missing photo is a plain tinted tile, never a
// stock picture of some other food.
export function Photo({ src, alt, width, eager = false, dim = false }: { src: string | null; alt: string; width: number; eager?: boolean; dim?: boolean }) {
  if (!src) return <span className="grid h-full w-full place-items-center bg-tint text-brand/50"><UtensilsCrossed size={22} aria-hidden="true" /></span>;
  return <FadeImage src={sizedImage(src, width * 2)} alt={alt} width={width} height={width} loading={eager ? "eager" : "lazy"} className={`h-full w-full object-cover ${dim ? "grayscale" : ""}`} />;
}

export function PriceLine({ pricePaise, discountPercent }: { pricePaise: number; discountPercent: number }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px] leading-5">
      <span className="font-extrabold tabular-nums">{formatPaise(Math.round(pricePaise * (1 - discountPercent / 100)))}</span>
      {discountPercent > 0 ? (
        <>
          <s className="text-xs tabular-nums text-ink-2">{formatPaise(pricePaise)}</s>
          <span className="rounded-md bg-gold px-1.5 text-xs font-extrabold leading-[18px]">{discountPercent}% off</span>
        </>
      ) : null}
    </span>
  );
}

// Add, or − n + once it is in the cart. Both are the same size, so swapping one for the
// other never moves the card. The invisible ::after makes each a full 44px target.
export function AddControl({ quantity, label, soldOut = false, closed = false, onAdd, onStep, className = "w-[92px]" }: {
  quantity: number;
  label: string;
  soldOut?: boolean;
  closed?: boolean;
  onAdd: (source: Element) => void;
  onStep: (delta: number) => void;
  className?: string;
}) {
  const target = "relative after:absolute after:-inset-y-1 after:inset-x-0";
  if (soldOut || closed) {
    return <span className={`grid h-9 place-items-center rounded-lg bg-off text-xs font-bold text-ink-2 ${className}`}>{soldOut ? "Sold out" : "Closed"}</span>;
  }
  if (quantity > 0) {
    return (
      <span className={`swap flex h-9 items-center justify-between rounded-lg bg-ink text-surface ${className}`}>
        <button type="button" aria-label={`Remove one ${label}`} onClick={() => onStep(-1)} className={`press grid h-9 w-[34px] place-items-center ${target}`}><Minus size={15} /></button>
        <span aria-live="polite" className="text-sm font-extrabold tabular-nums"><span key={quantity} className="tick inline-block">{quantity}</span></span>
        <button type="button" aria-label={`Add one more ${label}`} onClick={() => onStep(1)} className={`press grid h-9 w-[34px] place-items-center ${target}`}><Plus size={15} /></button>
      </span>
    );
  }
  return (
    <button type="button" aria-label={`Add ${label}`} onClick={(event) => onAdd(event.currentTarget)} className={`press flex h-9 items-center justify-center gap-1 rounded-lg border border-ink bg-white text-sm font-extrabold hover:bg-gold ${target} ${className}`}>
      Add <Plus size={14} strokeWidth={3} />
    </button>
  );
}

export type DishActions = {
  onAdd: (dish: StoreDish, source: Element) => void;
  onStep: (dish: StoreDish, delta: number) => void;
  onOpen: (dish: StoreDish) => void;
};

type DishProps = DishActions & { dish: StoreDish; quantity: number; closed: boolean; showKitchen?: boolean };

// Memoised: adding one dish re-renders that dish, not the other 260.
export const DishRow = memo(function DishRow({ dish, quantity, closed, showKitchen = false, onAdd, onStep, onOpen }: DishProps) {
  const control = <AddControl quantity={quantity} label={dish.name} soldOut={!dish.available} closed={closed} onAdd={(source) => onAdd(dish, source)} onStep={(delta) => onStep(dish, delta)} />;
  return (
    <article className={`reveal group flex gap-4 border-b border-line py-4 ${dish.available ? "" : "text-ink-2"}`}>
      <button type="button" onClick={() => onOpen(dish)} className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
        {showKitchen ? <span className="text-xs font-semibold text-brand-deep">{dish.kitchenName}</span> : null}
        <span className="flex items-start gap-2 text-[15px] font-bold leading-5"><span className="mt-[3px] empty:hidden"><VegMark isVeg={dish.isVeg} /></span>{dish.name}</span>
        <PriceLine pricePaise={dish.pricePaise} discountPercent={dish.discountPercent} />
        {dish.description ? <span className="line-clamp-2 text-sm leading-5 text-ink-2">{dish.description}</span> : null}
      </button>
      {dish.imageUrl ? (
        <div className="relative h-[122px] w-[104px] shrink-0">
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onOpen(dish)} className={`zoom block h-[104px] w-[104px] overflow-hidden rounded-xl bg-tint ${dish.available ? "" : "opacity-55"}`}><Photo src={dish.imageUrl} alt="" width={104} dim={!dish.available} /></button>
          <div className="absolute bottom-0 left-1.5">{control}</div>
        </div>
      ) : <div className="shrink-0 self-center">{control}</div>}
    </article>
  );
});

export const DishCard = memo(function DishCard({ dish, quantity, closed, onAdd, onStep, onOpen }: DishProps) {
  return (
    <article className="group flex w-[148px] flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card sm:w-[180px]">
      <button type="button" onClick={() => onOpen(dish)} className="flex flex-1 flex-col text-left">
        <span className="zoom block aspect-square w-full overflow-hidden bg-tint"><Photo src={dish.imageUrl} alt="" width={180} /></span>
        <span className="flex flex-1 flex-col gap-0.5 px-2.5 pt-2.5">
          <span className="line-clamp-2 min-h-10 text-[15px] font-bold leading-5">{dish.name}</span>
          <span className="flex items-center gap-1.5 truncate text-xs font-semibold leading-4 text-ink-2"><VegMark isVeg={dish.isVeg} />{dish.kitchenName}</span>
          <span className="mt-1"><PriceLine pricePaise={dish.pricePaise} discountPercent={dish.discountPercent} /></span>
        </span>
      </button>
      <div className="p-2.5"><AddControl className="w-full" quantity={quantity} label={dish.name} soldOut={!dish.available} closed={closed} onAdd={(source) => onAdd(dish, source)} onStep={(delta) => onStep(dish, delta)} /></div>
    </article>
  );
});
