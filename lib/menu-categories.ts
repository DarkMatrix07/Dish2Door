// Food categories for the home page ("What are you craving?"). Kitchens name their own
// courses freely ("Mains", "Chef's specials"), so there is no shared category list to
// read. A dish's own name is the best signal; its course name is the fallback. A dish
// that matches nothing simply has no category and is still found by search and in its
// kitchen, so this can never hide food.
export type MenuCategory = { key: string; label: string };

type Rule = MenuCategory & { pattern: RegExp };

// Order matters: the first match wins, so specific dishes come before broad words
// ("Biryani bowl" is biryani, "Chicken fried rice" is rice, "Ice cream shake" is a drink).
const RULES: Rule[] = [
  { key: "biryani", label: "Biryani", pattern: /\b(biryani|biriyani|pulao)\b/i },
  { key: "pizza", label: "Pizza", pattern: /\bpizzas?\b/i },
  { key: "burgers", label: "Burgers", pattern: /\b(burgers?|sandwich(es)?)\b/i },
  { key: "drinks", label: "Drinks", pattern: /\b(tea|chai|coffee|lassi|juices?|shakes?|milkshakes?|mojitos?|sodas?|smoothies?|beverages?|drinks?|lemonade|buttermilk)\b/i },
  { key: "desserts", label: "Desserts", pattern: /\b(brownies?|cakes?|ice ?creams?|desserts?|sweets?|gulab jamun|waffles?|pastry|pastries|kheer|halwa|donuts?)\b/i },
  { key: "rolls", label: "Rolls & wraps", pattern: /\b(rolls?|wraps?|shawarmas?|frankies?|kathi)\b/i },
  { key: "noodles", label: "Noodles", pattern: /\b(noodles?|chow ?mein|hakka|maggi|pasta|ramen)\b/i },
  { key: "rice", label: "Rice & bowls", pattern: /\b(rice|bowls?|thali|meals?)\b/i },
  { key: "tiffin", label: "Tiffin", pattern: /\b(dosas?|idl[iy]s?|vadas?|uttapams?|pooris?|puris?|parathas?|tiffins?|breakfast)\b/i },
  { key: "snacks", label: "Snacks", pattern: /\b(fries|momos?|samosas?|pakoras?|starters?|snacks?|sides?|garlic bread|nuggets|manchurian|lollipops?|65)\b/i },
  { key: "curries", label: "Curries & breads", pattern: /\b(curry|curries|masala|butter chicken|paneer|naans?|rotis?|kulchas?|dal|gravy|gravies|breads?)\b/i }
];

function match(text: string) {
  return RULES.find((rule) => rule.pattern.test(text)) ?? null;
}

export function categoryOf(dishName: string, courseName = ""): MenuCategory | null {
  const rule = match(dishName) ?? match(courseName);
  return rule ? { key: rule.key, label: rule.label } : null;
}

export type CategorySummary = MenuCategory & { count: number; imageUrl: string | null };

type Categorised = { category: string | null; available: boolean; imageUrl: string | null };

// Only categories somebody can order from right now, biggest first. The photo is a real
// dish from that category; null means the caller shows its own fallback.
export function summariseCategories(dishes: Categorised[]): CategorySummary[] {
  return RULES.flatMap(({ key, label }) => {
    const inCategory = dishes.filter((dish) => dish.category === key && dish.available);
    if (!inCategory.length) return [];
    return [{ key, label, count: inCategory.length, imageUrl: inCategory.find((dish) => dish.imageUrl)?.imageUrl ?? null }];
  }).sort((a, b) => b.count - a.count);
}
