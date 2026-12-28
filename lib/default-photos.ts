// Stand-in photos for dishes and kitchens the admin has not photographed. An uploaded
// photo always wins. Each picture below was checked by eye against the dishes it is used
// for (free Unsplash licence). No good match means no photo: the plain tile shows instead.
import { categoryOf } from "@/lib/menu-categories";

const PHOTO_IDS = {
  chickenBiryani: "1589302168068-964664d93dc0",
  legBiryani: "1631515243349-e0cb75fb8d3a",
  boneBiryani: "1719239885399-f87d992e0f18",
  muttonBiryani: "1716550781939-beb7d7247aae",
  eggAndLegBiryani: "1701579231305-d84d8af9a3fd",
  plainBiryani: "1697155406055-2db32d47ca07",
  vegBiryani: "1642821373181-696a54913e93",
  chickenFriedRice: "1603133872878-684f208fb84b",
  vegFriedRice: "1664717698774-84f62382613b",
  prawnFriedRice: "1551326844-4df70f78d0e9",
  plainRice: "1536304993881-ff6e9eefa2a6",
  noodles: "1612929633738-8fe44f7ec841",
  chickenCurry: "1764304733301-3a9f335f0c67",
  butterChicken: "1603894584373-5ac82b2ae398",
  muttonCurry: "1545247181-516773cae754",
  fishCurry: "1574484284002-952d92456975",
  prawns: "1559737558-2f5a35f4523b",
  paneerCurry: "1631452180519-c014fe946bc7",
  palakPaneer: "1589647363585-f4a7d3877b10",
  malaiKofta: "1606471191009-63994c53433b",
  paneerTikka: "1567188040759-fb8a883dc6d8",
  chickenTikka: "1628294895950-9805252327bc",
  tandoori: "1626074353765-517a681e40be",
  friedChicken: "1569058242253-92a9c755a0ec",
  chickenStrips: "1562967914-608f82629710",
  wings: "1567620832903-9fc6debc209f",
  flatbread: "1655979284091-eea0e93405ee",
  idli: "1589301760014-d929f3979dbc",
  dosa: "1668236543090-82eba5ee5976",
  chickenBurger: "1615297928064-24977384d0da",
  vegBurger: "1520072959219-c595dc870360",
  margherita: "1574071318508-1cdbab80d002",
  chickenPizza: "1565299624946-b28f40a0ae38",
  sandwich: "1528735602780-2552fd46c7af",
  chickenWrap: "1626700051175-6818013e1d4f",
  garlicBread: "1619535860434-ba1d8fa12536",
  momos: "1496116218417-1a781b1c416c",
  fries: "1585109649139-366815a0d713",
  whitePasta: "1645112411341-6c4fd023714a",
  chocolateShake: "1572490122747-3968b75cc699",
  strawberryShake: "1579954115545-a95591f28bfc",
  berryShake: "1553530666-ba11a7da3888",
  mangoShake: "1546173159-315724a31696",
  mojito: "1513558161293-cdaf765ed2fd",
  cola: "1556679343-c7306c1976bc",
  brownie: "1606313564200-e75d5e30476c",
  apple: "1560806887-1e4cd0b6cbd6",
  banana: "1571771894821-ce9b6c11b08e",
  orange: "1547514701-42782101795e",
  grapes: "1596363505729-4190a9506133",
  mango: "1553279768-865429fa0078",
  papaya: "1517282009859-f000ec3b26fe",
  dragonFruit: "1527325678964-54921661f888",
  strawberry: "1464965911861-746a04b4bca6",
  pomegranate: "1541344999736-83eca272f6fc",
  guava: "1536511132770-e5058c7e8c46",
  cake: "1578985545062-69928b1d9587",
} as const;

type PhotoKey = keyof typeof PHOTO_IDS;
const urlOf = (key: PhotoKey) => `https://images.unsplash.com/photo-${PHOTO_IDS[key]}?auto=format&fit=crop&w=1024&q=70`;
const DEFAULT_URLS = new Set((Object.keys(PHOTO_IDS) as PhotoKey[]).map(urlOf));

export const isDefaultPhoto = (url: string | null) => url !== null && DEFAULT_URLS.has(url);

// `veg` is used only for dishes marked veg and `non` only for dishes marked non-veg, so a
// vegetarian dish can never show meat. `any` has neither meat nor anything that says so.
type Rule = { pattern: RegExp; veg?: PhotoKey; non?: PhotoKey | PhotoKey[]; any?: PhotoKey };

// What the whole menu section is. "Chicken Tikka" under Pizzas is a pizza.
const SECTION_RULES: Rule[] = [
  { pattern: /burger pizza|\b(dips?|taco)/i },
  { pattern: /\bpizzas?\b|cheese volcano|cheese burst|chicken burst/i, veg: "margherita", non: "chickenPizza" },
  { pattern: /\bburgers?\b/i, veg: "vegBurger", non: "chickenBurger" },
  { pattern: /\bsandwich/i, veg: "sandwich" },
  { pattern: /\bgarlic bread/i, veg: "garlicBread" },
  { pattern: /\bwraps?\b/i, non: "chickenWrap" },
  { pattern: /\bnachoe?s\b/i },
  { pattern: /\bloaded fries\b/i, veg: "fries" }
];

// First match wins, so specific dishes come before broad words.
const DISH_RULES: Rule[] = [
  { pattern: /\bshakes?\b.*(choc|oreo|brownie)|(choc|oreo|brownie).*\bshakes?\b/i, veg: "chocolateShake", any: "chocolateShake" },
  { pattern: /strawberry.*\bshakes?\b/i, any: "strawberryShake" },
  { pattern: /black ?currant.*\bshakes?\b/i, any: "berryShake" },
  { pattern: /mango.*\bshakes?\b/i, any: "mangoShake" },
  { pattern: /\bshakes?\b/i },
  { pattern: /(mint|lime|lemon|apple|classic).*mojito/i, any: "mojito" },
  { pattern: /mojito/i },
  { pattern: /thumb?ps ?up|\b(coke|cola|pepsi)\b/i, any: "cola" },
  { pattern: /brownie/i, any: "brownie" },
  { pattern: /\b(biryani|biriyani)\b.*\brice\b|\bbiryani rice\b/i },
  { pattern: /(prawns?|fish).*biryani/i },
  { pattern: /(mutton|keema).*biryani/i, non: "muttonBiryani" },
  { pattern: /boneless.*biryani/i },
  { pattern: /egg.*biryani/i, non: "plainBiryani" },
  { pattern: /\b(biryani|biriyani)\b/i, veg: "vegBiryani", non: ["chickenBiryani", "legBiryani", "boneBiryani", "eggAndLegBiryani"] },
  { pattern: /curd rice|ragi/i },
  { pattern: /(white|plain|jeera|zeera|steamed) rice/i, any: "plainRice" },
  { pattern: /prawns?.*rice/i, non: "prawnFriedRice" },
  { pattern: /chicken.*rice/i, non: "chickenFriedRice" },
  { pattern: /\brice\b/i, any: "vegFriedRice" },
  { pattern: /noodles?/i, any: "noodles" },
  { pattern: /white sauce pasta/i, non: "whitePasta" },
  { pattern: /\bm[ao]mos?\b/i, any: "momos" },
  { pattern: /\bidl[iy]/i, any: "idli" },
  { pattern: /\b(egg|kal).*dosa/i },
  { pattern: /\bdosa/i, any: "dosa" },
  { pattern: /\b(naan|kulcha|roti|pulka|chapath?i|parath?a|patatha|parota)\b/i, veg: "flatbread" },
  { pattern: /\begg/i },
  { pattern: /palak paneer|paneer palak/i, veg: "palakPaneer" },
  { pattern: /malai kofta/i, veg: "malaiKofta" },
  { pattern: /pan+e+r (tikka|tandoori)$/i, veg: "paneerTikka" },
  { pattern: /(paneer|matar).*(masala|m\/s|curry|pyaza)|kadai paneer|matar paneer/i, veg: "paneerCurry" },
  { pattern: /butter chicken|chicken tikka masala/i, non: "butterChicken" },
  { pattern: /mutton.*(cur|rogan)|nalli/i, non: "muttonCurry" },
  { pattern: /fish curry/i, non: "fishCurry" },
  { pattern: /prawns? fry/i, non: "prawns" },
  { pattern: /wings/i, non: "wings" },
  { pattern: /(chicken|malai|reshmi) ?(tikka|kabab|kebab)$|reshmi/i, non: "chickenTikka" },
  { pattern: /tandoori|tangdi|kalmi/i, non: "tandoori" },
  { pattern: /popcorn|nuggets|fingers|\bpops\b/i, non: "chickenStrips" },
  { pattern: /loll[yi]?pop|chicken (65|555|pakodi|joints?|fry bone)$|crispy legs|basket chicken/i, non: "friedChicken" },
  { pattern: /(chicken|chickrm|natukodi).*(curry|masala)|(kadai|mughalai|punjab|hyderabad) chicken|^natukodi/i, non: "chickenCurry" },
  { pattern: /\bfries\b/i, any: "fries" },
  { pattern: /cake/i, any: "cake" }
];

// Only inside a Fruits section: "Mango" elsewhere may be a drink.
const FRUIT_RULES: Rule[] = [
  { pattern: /custard/i },
  { pattern: /apple/i, any: "apple" }, { pattern: /banana/i, any: "banana" }, { pattern: /orange/i, any: "orange" },
  { pattern: /grape/i, any: "grapes" }, { pattern: /mango/i, any: "mango" }, { pattern: /papaya/i, any: "papaya" },
  { pattern: /dragon/i, any: "dragonFruit" }, { pattern: /strawberry/i, any: "strawberry" },
  { pattern: /pomegranate/i, any: "pomegranate" }, { pattern: /guava/i, any: "guava" }
];

// Same name, same picture, but different dishes spread across the choices.
function spread(text: string, size: number) {
  let hash = 0;
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return hash % size;
}

type DishFacts = { name: string; section?: string; isVeg: boolean | null };

export function defaultDishPhoto({ name, section = "", isVeg }: DishFacts): string | null {
  // Bracketed notes ("(3 pieces)", "(Full)") are not part of the dish's name.
  const dish = name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const isDrinkSection = /shake|mojito/i.test(section);
  const rule = SECTION_RULES.find((entry) => entry.pattern.test(section) || entry.pattern.test(dish))
    ?? (/\bfruits?\b/i.test(section)
      ? FRUIT_RULES.find((entry) => entry.pattern.test(dish))
      : DISH_RULES.find((entry) => entry.pattern.test(isDrinkSection ? `${dish} ${section}` : dish)));
  if (!rule) return null;
  const choice = (isVeg === true ? rule.veg : isVeg === false ? rule.non : undefined) ?? rule.any;
  if (!choice) return null;
  return urlOf(typeof choice === "string" ? choice : choice[spread(dish.toLowerCase(), choice.length)]);
}

const KITCHEN_PHOTOS: Record<string, PhotoKey> = {
  biryani: "chickenBiryani", rice: "vegFriedRice", noodles: "noodles", curries: "butterChicken",
  snacks: "friedChicken", desserts: "cake", pizza: "margherita", tiffin: "dosa"
};

type KitchenDish = { name: string; imageUrl: string | null; section: string };

// A kitchen without its own photo shows one of its own dishes if it has a real photo of
// one, or else a picture of the kind of food it sells most of.
export function defaultKitchenPhoto(dishes: KitchenDish[]): string | null {
  const own = dishes.find((dish) => dish.imageUrl)?.imageUrl;
  if (own) return own;
  const counts = new Map<string, number>();
  for (const dish of dishes) {
    const key = categoryOf(dish.name, dish.section)?.key;
    if (key && KITCHEN_PHOTOS[key]) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return top ? urlOf(KITCHEN_PHOTOS[top[0]]) : null;
}

type PhotoDish = { name: string; imageUrl: string | null; isVeg: boolean | null };

// A combo shows a real photo of something in it, or else a stand-in for its first dish that has one.
export function defaultComboPhoto(dishes: PhotoDish[]): string | null {
  return dishes.find((dish) => dish.imageUrl)?.imageUrl
    ?? dishes.map((dish) => defaultDishPhoto(dish)).find((url) => url !== null)
    ?? null;
}

type Shop = {
  courses: { id: string; name: string }[];
  menuItems: (PhotoDish & { courseId: string })[];
  combos: { imageUrl: string | null; items: { menuItem: PhotoDish }[] }[];
};

export function withDefaultPhotos<T extends Shop>(shop: T): T {
  const sections = new Map(shop.courses.map((course) => [course.id, course.name]));
  return {
    ...shop,
    menuItems: shop.menuItems.map((dish) => ({ ...dish, imageUrl: dish.imageUrl ?? defaultDishPhoto({ name: dish.name, section: sections.get(dish.courseId), isVeg: dish.isVeg }) })),
    combos: shop.combos.map((combo) => ({ ...combo, imageUrl: combo.imageUrl ?? defaultComboPhoto(combo.items.map((line) => line.menuItem)) }))
  };
}
