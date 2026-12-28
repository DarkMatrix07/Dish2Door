"use client";

import { ShoppingBag } from "lucide-react";
import { usePathname } from "next/navigation";
import { ShopTabs } from "@/components/customer/SiteNav";
import { PageShell } from "@/components/customer/PageShell";

// The home page's shape in still blocks, so real content fills in without moving anything.
export default function CustomerLoading() {
  const pathname = usePathname();
  return (
    <PageShell role="status" aria-label="Loading">
      <div style={{ viewTransitionName: "site-header" }} className="border-b border-line bg-page"><div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 sm:px-8"><span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-gold"><ShoppingBag size={16} strokeWidth={2.4} /></span><span className="text-lg font-extrabold tracking-[-0.02em]">Dish2Door</span></div></div>
      <ShopTabs pathname={pathname} />
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
        <span className="skeleton mt-3 block h-12 rounded-xl" />
        <span className="skeleton mt-3 block h-[118px] rounded-xl" />
        <div className="mt-7 flex gap-4 overflow-hidden">{[0, 1, 2, 3, 4, 5].map((key) => <span key={key} className="skeleton h-[72px] w-[72px] shrink-0 rounded-full" />)}</div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((key) => <span key={key} className="skeleton block h-[114px] rounded-xl" />)}</div>
      </div>
    </PageShell>
  );
}
