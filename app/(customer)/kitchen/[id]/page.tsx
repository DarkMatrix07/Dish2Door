import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ClosedOrders } from "@/components/customer/ClosedOrders";
import { KitchenMenu } from "@/components/customer/KitchenMenu";
import { listActiveCampuses, toPublicCampus } from "@/lib/campus";
import { getSettings } from "@/lib/settings";
import { getKitchenMenu } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const loadKitchen = cache(getKitchenMenu);
type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const kitchen = await loadKitchen((await params).id);
  return { title: kitchen ? `${kitchen.name} | Dish2Door` : "Dish2Door" };
}

export default async function KitchenPage({ params }: Params) {
  const { id } = await params;
  const [kitchen, campuses, settings] = await Promise.all([loadKitchen(id), listActiveCampuses(), getSettings()]);
  if (!settings.ordersOpen) return <ClosedOrders message={settings.closedMessage} contactNumber={settings.contactNumber} />;
  if (!kitchen) notFound();
  return <KitchenMenu kitchen={kitchen} campuses={campuses.map(toPublicCampus)} />;
}
