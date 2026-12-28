"use client";

import { UtensilsCrossed } from "lucide-react";
import { useEffect } from "react";
import { ContactNumber } from "@/components/customer/ContactNumber";
import { PageShell } from "@/components/customer/PageShell";
import { clearStoredCart } from "@/lib/cart";

// The whole page while ordering is closed: no menus, tabs or cart around it.
export function ClosedOrders({ message, contactNumber }: { message: string; contactNumber: string }) {
  useEffect(() => { clearStoredCart(); }, []);
  return (
    <PageShell className="flex flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-lg font-extrabold tracking-[-0.02em]">Dish2Door</p>
      <span className="bob mt-6 grid h-16 w-16 place-items-center rounded-full bg-tint text-brand"><UtensilsCrossed size={26} aria-hidden="true" /></span>
      <h1 className="rise mt-5 max-w-xl text-[30px] font-extrabold leading-9 tracking-[-0.03em] sm:text-5xl sm:leading-[1.1]">Orders are closed for today</h1>
      <p className="mt-4 max-w-md text-base leading-7 text-ink-2">{message}</p>
      <p className="mt-2 font-bold">Contact: <ContactNumber value={contactNumber} /></p>
      <button type="button" onClick={() => window.location.reload()} className="press mt-8 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-sm font-bold text-surface">Check again</button>
    </PageShell>
  );
}
