import { prisma } from "@/lib/db";
import { defaultComboPhoto, defaultDishPhoto, defaultKitchenPhoto } from "@/lib/default-photos";
import { categoryOf } from "@/lib/menu-categories";
import type { StoreCombo, StoreDish, StoreKitchen } from "@/lib/storefront-types";

// Menu data for the customer site. Explicit selects: the browser only needs these
// columns, and shipping the rest inflated the page for 260+ items.
const ONLINE = { active: true, orderMode: "ONLINE_PAYMENT" } as const;

const dishSelect = {
  id: true, name: true, description: true, pricePaise: true, discountPercent: true,
  imageUrl: true, available: true, isVeg: true, sizeLabel: true, courseId: true,
  course: { select: { name: true } }
} as const;

type DishRow = {
  id: string; name: string; description: string | null; pricePaise: number; discountPercent: number;
  imageUrl: string | null; available: boolean; isVeg: boolean | null; sizeLabel: string | null; courseId: string;
  course: { name: string };
};

function toDish(row: DishRow, kitchen: { id: string; name: string }): StoreDish {
  const { course, sizeLabel, ...dish } = row;
  return {
    ...dish,
    imageUrl: dish.imageUrl ?? defaultDishPhoto({ name: dish.name, section: course.name, isVeg: dish.isVeg }),
    // Sizes are separate menu rows; the name must say which one is being bought.
    name: sizeLabel ? `${dish.name} (${sizeLabel})` : dish.name,
    category: categoryOf(dish.name, course.name)?.key ?? null,
    kitchenId: kitchen.id,
    kitchenName: kitchen.name.trim()
  };
}

function kitchenPhoto(row: { imageUrl: string | null; menuItems: DishRow[] }) {
  return row.imageUrl ?? defaultKitchenPhoto(row.menuItems.map((item) => ({ name: item.name, imageUrl: item.imageUrl, section: item.course.name })));
}

export async function getHomeMenu(): Promise<{ kitchens: StoreKitchen[]; dishes: StoreDish[] }> {
  const rows = await prisma.restaurant.findMany({
    where: ONLINE,
    select: {
      id: true, name: true, description: true, imageUrl: true,
      courses: { select: { name: true }, orderBy: { sortOrder: "asc" } },
      menuItems: { select: dishSelect, orderBy: { name: "asc" } }
    },
    orderBy: { name: "asc" }
  });
  return {
    kitchens: rows.map((row) => ({
      id: row.id,
      name: row.name.trim(),
      description: row.description,
      imageUrl: kitchenPhoto(row),
      courseNames: row.courses.map((course) => course.name),
      dishCount: row.menuItems.filter((item) => item.available).length,
      maxDiscountPercent: row.menuItems.reduce((max, item) => (item.available ? Math.max(max, item.discountPercent) : max), 0)
    })),
    dishes: rows.flatMap((row) => row.menuItems.map((item) => toDish(item, row)))
  };
}

export type KitchenMenu = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  courses: { id: string; name: string }[];
  dishes: StoreDish[];
  combos: StoreCombo[];
};

export async function getKitchenMenu(id: string): Promise<KitchenMenu | null> {
  const row = await prisma.restaurant.findFirst({
    where: { id, ...ONLINE },
    select: {
      id: true, name: true, description: true, imageUrl: true,
      courses: { select: { id: true, name: true }, orderBy: { sortOrder: "asc" } },
      menuItems: { select: dishSelect, orderBy: [{ name: "asc" }, { sizeOrder: "asc" }] },
      combos: {
        where: { active: true },
        select: {
          id: true, name: true, description: true, imageUrl: true, comboPricePaise: true,
          items: {
            select: { id: true, quantity: true, menuItem: { select: { name: true, imageUrl: true, isVeg: true, available: true, pricePaise: true, discountPercent: true } } },
            orderBy: { menuItem: { name: "asc" } }
          }
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
      }
    }
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name.trim(),
    description: row.description,
    imageUrl: kitchenPhoto(row),
    courses: row.courses,
    dishes: row.menuItems.map((item) => toDish(item, row)),
    combos: row.combos.map((combo) => ({
      id: combo.id,
      name: combo.name,
      imageUrl: combo.imageUrl ?? defaultComboPhoto(combo.items.map((line) => line.menuItem)),
      pricePaise: combo.comboPricePaise,
      separatePaise: combo.items.reduce((sum, line) => sum + Math.round(line.menuItem.pricePaise * (1 - line.menuItem.discountPercent / 100)) * line.quantity, 0),
      contents: combo.items.map((line) => `${line.quantity}× ${line.menuItem.name}`).join(", "),
      available: combo.items.length > 0 && combo.items.every((line) => line.menuItem.available),
      kitchenId: row.id,
      kitchenName: row.name.trim()
    }))
  };
}
