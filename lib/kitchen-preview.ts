// What the customer just tapped on the home page, kept for a moment so the kitchen's
// loading screen can show its real photo and name straight away.
type KitchenPreview = { id: string; name: string; imageUrl: string | null };

let latest: KitchenPreview | null = null;

export function rememberKitchen(preview: KitchenPreview) {
  latest = preview;
}

export function previewOf(id: unknown) {
  return latest?.id === id ? latest : null;
}

export const kitchenTransitionName = (id: string) => `kitchen-${id}`;
