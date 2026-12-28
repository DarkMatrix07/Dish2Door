"use client";

import { AddControl, Photo, PriceLine, VegMark, type DishActions } from "@/components/customer/DishParts";
import { isDefaultPhoto } from "@/lib/default-photos";
import { Sheet } from "@/components/customer/Sheet";
import type { StoreDish } from "@/lib/storefront-types";
import Link from "next/link";

export function DishSheet({ dish, quantity, linkKitchen = false, onClose, onAdd, onStep }: Pick<DishActions, "onAdd" | "onStep"> & { dish: StoreDish | null; quantity: number; linkKitchen?: boolean; onClose: () => void }) {
  return (
    <Sheet open={dish !== null} onClose={onClose} label={dish?.name ?? "Dish"} media={dish?.imageUrl ? <div className="aspect-[4/3] overflow-hidden bg-tint"><Photo src={dish.imageUrl} alt={dish.name} width={512} eager dim={!dish.available} /></div> : undefined}>
      {dish ? (
        <div className="p-4 sm:p-6" data-fly-source="">
          {linkKitchen
            ? <Link href={`/kitchen/${dish.kitchenId}`} transitionTypes={["nav-forward"]} className="inline-flex min-h-8 items-center text-xs font-bold text-brand-deep hover:underline">{dish.kitchenName}</Link>
            : <p className="text-xs font-semibold text-ink-2">{dish.kitchenName}</p>}
          <h2 className="flex items-start gap-2 pr-12 text-[22px] font-extrabold leading-7 tracking-[-0.02em]"><span className="mt-[7px] empty:hidden"><VegMark isVeg={dish.isVeg} /></span>{dish.name}</h2>
          {dish.description ? <p className="mt-2 text-sm leading-6 text-ink-2">{dish.description}</p> : null}
          {isDefaultPhoto(dish.imageUrl) ? <p className="mt-2 text-xs text-ink-2">Photo is for reference. Your dish may look different.</p> : null}
          <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
            <PriceLine pricePaise={dish.pricePaise} discountPercent={dish.discountPercent} />
            <AddControl className="w-[120px]" quantity={quantity} label={dish.name} soldOut={!dish.available} onAdd={(source) => onAdd(dish, source)} onStep={(delta) => onStep(dish, delta)} />
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
