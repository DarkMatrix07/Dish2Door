"use client";

import { AddControl, Photo } from "@/components/customer/DishParts";
import type { StoreCombo } from "@/lib/storefront-types";
import { formatPaise } from "@/lib/utils";

// Wide offer card. The saving is worked out from the dishes' own prices, never typed in.
export function ComboCard({ combo, quantity, closed, showKitchen = false, eager = false, drift = false, onAdd, onStep, className = "" }: {
  combo: StoreCombo; quantity: number; closed: boolean; showKitchen?: boolean; eager?: boolean; drift?: boolean;
  onAdd: (source: Element) => void; onStep: (delta: number) => void; className?: string;
}) {
  const saving = combo.separatePaise - combo.pricePaise;
  return (
    <article className={`flex overflow-hidden rounded-[20px] bg-gold text-ink ${className}`}>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <p className="text-xs font-bold">{saving > 0 ? `Combo · save ${formatPaise(saving)}` : "Combo"}</p>
        <h3 className="mt-1 line-clamp-2 text-lg font-extrabold leading-[22px] tracking-[-0.01em]">{combo.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs font-medium leading-4">{showKitchen ? `${combo.kitchenName} · ` : ""}{combo.contents}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="leading-5"><span className="text-[15px] font-extrabold tabular-nums">{formatPaise(combo.pricePaise)}</span>{saving > 0 ? <s className="ml-1.5 text-xs tabular-nums">{formatPaise(combo.separatePaise)}</s> : null}</span>
          <AddControl quantity={quantity} label={combo.name} soldOut={!combo.available} closed={closed} onAdd={onAdd} onStep={onStep} />
        </div>
      </div>
      {/* Absolute, so the text sets the card's height and the photo fills it. */}
      <div className="relative min-h-[150px] w-[34%] shrink-0 overflow-hidden bg-tint"><div className={`absolute inset-0 ${drift ? "drift" : ""}`}><Photo src={combo.imageUrl} alt="" width={160} eager={eager} dim={!combo.available} /></div></div>
    </article>
  );
}
