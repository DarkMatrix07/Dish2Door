import { QuietPage } from "@/components/customer/QuietPage";
import { WhatsAppStorefront } from "@/components/customer/WhatsAppStorefront";
import { listActiveCampuses, toPublicCampus } from "@/lib/campus";
import { prisma } from "@/lib/db";
import { withDefaultPhotos } from "@/lib/default-photos";

export const dynamic = "force-dynamic";

const SHOP_SLUG = "dominos-pizza";

async function getPizzaShop() {
  return prisma.restaurant.findUnique({
    where: { slug: SHOP_SLUG },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      imageUrl: true,
      active: true,
      acceptingOrders: true,
      restrictedToCampusCode: true,
      whatsappNumber: true,
      courses: { select: { id: true, name: true }, orderBy: { sortOrder: "asc" } },
      menuItems: {
        where: { available: true },
        select: {
          id: true,
          name: true,
          description: true,
          pricePaise: true,
          discountPercent: true,
          imageUrl: true,
          courseId: true,
          sizeLabel: true,
          isVeg: true,
          sizeOrder: true
        },
        orderBy: [{ name: "asc" }, { sizeOrder: "asc" }]
      },
      combos: {
        where: { active: true },
        select: {
          id: true,
          name: true,
          description: true,
          imageUrl: true,
          comboPricePaise: true,
          items: {
            select: {
              id: true,
              quantity: true,
              menuItem: {
                select: { id: true, name: true, imageUrl: true, isVeg: true, pricePaise: true, discountPercent: true, available: true }
              }
            }
          }
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
      }
    }
  });
}

// Isolated from the kitchens on purpose: a WhatsApp shop has its own checkout flow (no
// Razorpay, no shared cart).
export default async function PizzaPage() {
  const [shop, campuses] = await Promise.all([getPizzaShop(), listActiveCampuses()]);

  if (!shop || !shop.active) {
    return <QuietPage title="Pizza is coming soon" body="We're still setting this up. The campus kitchens are open in the meantime." />;
  }

  // Gate a closed shop on the server so the menu is never sent to the browser.
  if (!shop.acceptingOrders) {
    return <QuietPage closed title={`${shop.name} is closed`} body="We're not taking pizza orders right now. Check back a little later, or browse the campus kitchens." />;
  }

  return <WhatsAppStorefront shop={withDefaultPhotos(shop)} campuses={campuses.map(toPublicCampus)} cartPrefix="dish2door_pizza_cart" searchPlaceholder="Search pizzas and sides" itemsWord="pizzas and sides" />;
}
