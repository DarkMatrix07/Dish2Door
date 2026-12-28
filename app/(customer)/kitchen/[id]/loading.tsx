"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { KitchenHero } from "@/components/customer/KitchenHero";
import { PageShell } from "@/components/customer/PageShell";
import { previewOf } from "@/lib/kitchen-preview";

export default function KitchenLoading() {
  const preview = previewOf(useParams().id);
  return (
    <PageShell role="status" aria-label="Loading menu">
      <div style={{ viewTransitionName: "site-header" }} className="border-b border-line bg-page"><div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 sm:px-8"><ArrowLeft size={20} /></div></div>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
        {preview ? <KitchenHero {...preview} /> : <span className="skeleton mt-3 block h-[132px] rounded-[20px] sm:h-[180px]" />}
        <span className="skeleton mt-3 block h-12 rounded-xl" />
        <div className="mt-2.5 flex gap-2">{[0, 1, 2].map((key) => <span key={key} className="skeleton h-10 w-24 rounded-full" />)}</div>
        {[0, 1, 2].map((key) => (
          <div key={key} className="mx-auto flex gap-4 border-b border-line py-4 lg:max-w-[600px]"><div className="flex-1"><span className="skeleton block h-5 w-3/4 rounded-lg" /><span className="skeleton mt-2 block h-5 w-16 rounded-lg" /></div><span className="skeleton h-[122px] w-[104px] rounded-xl" /></div>
        ))}
      </div>
    </PageShell>
  );
}
