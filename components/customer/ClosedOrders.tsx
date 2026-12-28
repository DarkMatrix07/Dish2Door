"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ContactNumber } from "@/components/customer/ContactNumber";
import { QuietPage } from "@/components/customer/QuietPage";
import { clearStoredCart } from "@/lib/cart";

export function ClosedOrders({ message, contactNumber }: { message: string; contactNumber: string }) {
  useEffect(() => { clearStoredCart(); }, []);
  return (
    <QuietPage closed title="Orders are closed for today" body={<><p>{message}</p><p className="mt-1 font-bold text-ink">Contact: <ContactNumber value={contactNumber} /></p></>}>
      <Link href="/" transitionTypes={["nav-back"]} className="press mt-6 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-sm font-bold text-surface">Look through the menus</Link>
    </QuietPage>
  );
}
