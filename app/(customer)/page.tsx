import { ClosedOrders } from "@/components/customer/ClosedOrders";
import { HomeStore } from "@/components/customer/HomeStore";
import { QuietPage } from "@/components/customer/QuietPage";
import { listActiveCampuses, toPublicCampus } from "@/lib/campus";
import { getFeaturedData } from "@/lib/featured";
import { getSettings } from "@/lib/settings";
import { getHomeMenu } from "@/lib/storefront";

export const dynamic = "force-dynamic";

async function getHomeData() {
  try {
    const [campuses, menu, featured] = await Promise.all([listActiveCampuses(), getHomeMenu(), getFeaturedData()]);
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
      campuses: campuses.map(toPublicCampus)
    };
  } catch (error) {
    console.error("[home] menu could not be loaded:", error);
    return null;
  }
}

export default async function CustomerHomePage() {
  const settings = await getSettings().catch(() => null);
  // Gate on the server so no menu is sent to the browser while ordering is closed.
  if (settings && !settings.ordersOpen) {
    return <ClosedOrders message={settings.closedMessage} contactNumber={settings.contactNumber} />;
  }

  const data = await getHomeData();
  if (!data) {
    return (
      <QuietPage title="The menu could not be loaded" body="Please try again in a minute.">
        {/* A plain link on purpose: it reloads the page instead of reusing the failed one. */}
        <a href="" className="press mt-6 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-sm font-bold text-surface">Try again</a>
      </QuietPage>
    );
  }
  return <HomeStore {...data} />;
}
