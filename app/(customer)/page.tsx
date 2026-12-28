import { HomeStore } from "@/components/customer/HomeStore";
import { listActiveCampuses, toPublicCampus } from "@/lib/campus";
import { getFeaturedData } from "@/lib/featured";
import { getSettings } from "@/lib/settings";
import { getHomeMenu } from "@/lib/storefront";

export const dynamic = "force-dynamic";

async function getHomeData() {
  try {
    const [settings, campuses, menu, featured] = await Promise.all([getSettings(), listActiveCampuses(), getHomeMenu(), getFeaturedData()]);
    return {
      ...menu,
      trendingIds: featured.topDishes.map((dish) => dish.id),
      valueIds: featured.valuePicks.map((dish) => dish.id),
      combos: featured.combos.map((combo) => ({
        id: combo.id,
        name: combo.name,
        imageUrl: combo.imageUrl,
        pricePaise: combo.comboPricePaise,
        separatePaise: combo.realTotalPaise,
        contents: combo.items.map((line) => `${line.quantity}× ${line.name}`).join(", "),
        available: true,
        kitchenId: combo.restaurantId,
        kitchenName: combo.restaurantName
      })),
      campuses: campuses.map(toPublicCampus),
      closed: settings.ordersOpen ? null : { message: settings.closedMessage, contact: settings.contactNumber }
    };
  } catch (error) {
    console.error("[home] menu could not be loaded:", error);
    return null;
  }
}

export default async function CustomerHomePage() {
  const data = await getHomeData();
  if (!data) {
    return (
      <HomeStore
        kitchens={[]} dishes={[]} trendingIds={[]} valueIds={[]} combos={[]} campuses={[]}
        closed={{ message: "The menu could not be loaded. Please try again in a minute.", contact: "63022 50978" }}
      />
    );
  }
  return <HomeStore {...data} />;
}
