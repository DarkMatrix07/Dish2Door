import { redirect } from "next/navigation";

// The menu is now the home page, and each kitchen has its own page. Links shared before
// that (/menu and /menu?kitchen=<id>) still land in the right place.
export default async function MenuRedirect({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[] }> }) {
  const { kitchen } = await searchParams;
  redirect(typeof kitchen === "string" && kitchen ? `/kitchen/${encodeURIComponent(kitchen)}` : "/");
}
