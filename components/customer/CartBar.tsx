"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatPaise } from "@/lib/utils";

type Props = { count: number; totalPaise: number; hidden?: boolean; className?: string } & ({ href: string } | { onOpen: () => void });

// The one cart bar, used by the kitchens (links to /cart) and by the WhatsApp shops
// (opens their own checkout). Pages keep space for it, so its arrival moves nothing.
export function CartBar(props: Props) {
  const { count, totalPaise, hidden = false, className = "" } = props;
  const inside = (
    <>
      <span key={count} className="tick inline-block font-bold tabular-nums">{count} {count === 1 ? "item" : "items"} · {formatPaise(totalPaise)}</span>
      <span className="flex items-center gap-2 font-extrabold text-gold">View cart <ArrowRight key={`arrow-${count}`} size={17} className="nudge" /></span>
    </>
  );
  const look = "press pointer-events-auto flex h-14 w-full max-w-lg items-center justify-between rounded-xl bg-ink px-4 text-[15px] text-surface shadow-float";
  return (
    <AnimatePresence>
      {count > 0 && !hidden ? (
        <motion.div
          style={{ viewTransitionName: "cart-bar" }}
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] ${className}`}
          initial={{ y: "110%" }}
          animate={{ y: 0, transition: { duration: 0.24, ease: [0.2, 0, 0, 1] } }}
          exit={{ y: "110%", transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
        >
          {"href" in props
            ? <Link href={props.href} transitionTypes={["nav-forward"]} data-cart-target="" className={look}>{inside}</Link>
            : <button type="button" onClick={props.onOpen} data-cart-target="" className={look}>{inside}</button>}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
