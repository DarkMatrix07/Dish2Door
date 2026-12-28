import type { StoredCartItem } from "@/lib/cart";

// Browser-safe shapes for the customer menu (no Prisma import).
export type StoreDish = {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  discountPercent: number;
  imageUrl: string | null;
  available: boolean;
  isVeg: boolean | null;
  courseId: string;
  category: string | null;
  kitchenId: string;
  kitchenName: string;
};

export type StoreCombo = {
  id: string;
  name: string;
  imageUrl: string | null;
  pricePaise: number;
  separatePaise: number;
  contents: string;
  available: boolean;
  kitchenId: string;
  kitchenName: string;
};

export type StoreKitchen = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  courseNames: string[];
  dishCount: number;
  maxDiscountPercent: number;
};

export function dishCartLine(dish: StoreDish): StoredCartItem {
  return {
    id: dish.id, kind: "item", name: dish.name, description: dish.description,
    pricePaise: dish.pricePaise, discountPercent: dish.discountPercent, imageUrl: dish.imageUrl,
    available: dish.available, quantity: 1, restaurantId: dish.kitchenId, restaurantName: dish.kitchenName
  };
}

export function comboCartLine(combo: StoreCombo): StoredCartItem {
  return {
    id: `combo:${combo.id}`, kind: "combo", comboId: combo.id, name: combo.name, description: combo.contents,
    pricePaise: combo.pricePaise, discountPercent: 0, imageUrl: combo.imageUrl,
    available: combo.available, quantity: 1, restaurantId: combo.kitchenId, restaurantName: combo.kitchenName
  };
}
