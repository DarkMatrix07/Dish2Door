"use client";

import { motion, useAnimationControls } from "framer-motion";
import { Check, CheckCircle2, Gift, LockKeyhole, MessageCircle, RefreshCw, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Confetti } from "@/components/customer/Confetti";
import { SiteNav } from "@/components/customer/SiteNav";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { readApiJson } from "@/lib/api-client";
import { reviewLinkProblemMessage } from "@/lib/review-link-messages";
import { formatPaise } from "@/lib/utils";
import { SUPPORT_WHATSAPP_NUMBER } from "@/lib/whatsapp-order";

type Order = {
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  deliveryType: "GATE" | "HOSTEL";
  hostelBlock: string | null;
  orderSlot: "AFTERNOON" | "NIGHT" | null;
  status: "ORDER_CONFIRMED" | "REACHED_CAMPUS" | "DELIVERED" | "CANCELLED";
  totalPaise: number;
  restaurant: { name: string };
  items: { id: string; nameSnapshot: string; quantity: number; linePaise: number }[];
  rating: null | { id: string };
};

type ReviewView = { trackingCode: string; restaurantName: string; items: string[]; alreadyRated: boolean };

const steps = [
  { key: "ORDER_CONFIRMED", label: "Kitchen", now: "Your order is confirmed", helper: "The kitchen has received it." },
  { key: "REACHED_CAMPUS", label: "On campus", now: "Your order has reached campus", helper: "It's ready to be handed over." },
  { key: "DELIVERED", label: "You", now: "Delivered. Enjoy your food!", helper: "This order is complete." }
];

function statusIndex(status: Order["status"]) {
  if (status === "DELIVERED") return 2;
  if (status === "REACHED_CAMPUS") return 1;
  return 0;
}

function StarRating({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  return (
    <div>
      <p className="text-sm font-bold">{label}</p>
      <div className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""} for ${label.toLowerCase()}`} onClick={() => onChange(n)} className="press grid h-11 w-11 place-items-center">
            <Star size={29} className={n <= value ? "fill-gold text-gold" : "fill-transparent text-ink/30"} />
          </button>
        ))}
      </div>
    </div>
  );
}

type RatingDraft = { foodRating: number; deliveryRating: number; review: string };

function RatingCard({ rating, setRating, busy, onSubmit }: { rating: RatingDraft; setRating: (value: RatingDraft) => void; busy: boolean; onSubmit: () => void }) {
  return (
    <section aria-label="Rate your order" className="mt-5 rounded-xl border border-line bg-white p-4 shadow-card">
      <h2 className="text-lg font-extrabold leading-6">How was your order?</h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><Gift size={15} className="shrink-0 text-brand" /> Every 3 reviews unlock a spin on the discount wheel.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <StarRating label="Food rating" value={rating.foodRating} onChange={(value) => setRating({ ...rating, foodRating: value })} />
        <StarRating label="Delivery rating" value={rating.deliveryRating} onChange={(value) => setRating({ ...rating, deliveryRating: value })} />
      </div>
      <label className="mt-3 block text-sm font-bold">Anything to add? (optional)
        <textarea className="mt-1.5 min-h-24 w-full resize-y rounded-xl border border-line bg-white p-3 text-base font-normal leading-6 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" value={rating.review} onChange={(event) => setRating({ ...rating, review: event.target.value })} />
      </label>
      <button type="button" onClick={onSubmit} disabled={busy} className="press mt-3 h-12 w-full rounded-xl bg-ink px-6 text-sm font-extrabold text-surface disabled:opacity-60 sm:w-auto">{busy ? "Submitting…" : "Submit rating"}</button>
    </section>
  );
}

export function TrackingClient({ trackingCode, reviewToken }: { trackingCode: string; reviewToken?: string }) {
  const [passcode, setPasscode] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  // A wrong passcode shakes the card, like a phone lock screen.
  const unlockCard = useAnimationControls();
  // Set when the customer lands here straight from a successful payment.
  const [celebrate, setCelebrate] = useState(false);
  const [rating, setRating] = useState({ foodRating: 5, deliveryRating: 5, review: "" });
  // One-tap review link (?review=...). It opens only a rating form for this order: order
  // code, restaurant and item names. Anything more needs the passcode.
  const [reviewLoading, setReviewLoading] = useState(Boolean(reviewToken));
  const [reviewView, setReviewView] = useState<ReviewView | null>(null);
  const [reviewDone, setReviewDone] = useState(false);
  // Friendly reason shown on the passcode screen when a review link could not be used.
  const [linkProblem, setLinkProblem] = useState<string | null>(null);

  useEffect(() => {
    const savedPasscode = window.sessionStorage.getItem(`dish2door_passcode_${trackingCode}`);
    if (savedPasscode) {
      setPasscode(savedPasscode);
      window.sessionStorage.removeItem(`dish2door_passcode_${trackingCode}`);
      setReviewLoading(false);
      void verify(savedPasscode, { celebrate: true });
      return;
    }
    if (!reviewToken) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/tracking/${trackingCode}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: reviewToken }) });
        const data = await readApiJson<{ error?: string; review?: ReviewView }>(response, reviewLinkProblemMessage("invalid"));
        if (cancelled) return;
        if (!response.ok || !data.review) throw new Error(data.error ?? reviewLinkProblemMessage("invalid"));
        setReviewView(data.review);
        setReviewDone(data.review.alreadyRated);
      } catch (error) {
        if (!cancelled) setLinkProblem(error instanceof Error ? error.message : reviewLinkProblemMessage("invalid"));
      } finally {
        if (!cancelled) setReviewLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [trackingCode, reviewToken]);

  async function verify(passcodeOverride?: string, options: { refresh?: boolean; celebrate?: boolean } = {}) {
    if (options.refresh) setRefreshing(true); else setBusy(true);
    try {
      const response = await fetch(`/api/tracking/${trackingCode}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: passcodeOverride ?? passcode }) });
      const data = await readApiJson<{ error?: string; order: Order }>(response, "Could not verify this order");
      // The server keeps the 429 body identical to a wrong passcode, but the person
      // who typed the right one deserves to know they only need to wait.
      if (response.status === 429) throw new Error("Too many attempts on this order. Please wait a few minutes and try again.");
      if (!response.ok) throw new Error(data.error ?? "Could not verify this order");
      setOrder(data.order);
      if (options.refresh) toast.success("Status updated");
      if (options.celebrate && data.order.status !== "CANCELLED") setCelebrate(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify this order");
      if (!options.refresh) void unlockCard.start({ x: [0, -12, 12, -8, 8, -3, 0], transition: { duration: 0.45 } });
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }

  async function submitRating() {
    if (ratingBusy) return;
    setRatingBusy(true);
    const usingReviewLink = Boolean(reviewView && reviewToken);
    try {
      const response = await fetch(`/api/tracking/${trackingCode}/rating`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(usingReviewLink ? { token: reviewToken, ...rating } : { passcode, ...rating }) });
      const data = await readApiJson<{ error?: string; rating: { id: string } }>(response, "Could not submit rating");
      // The link went stale between opening it and submitting (used elsewhere, expired).
      // Hand over to the passcode screen with a plain explanation instead of a dead end.
      if (usingReviewLink && response.status === 401) {
        setReviewView(null);
        setLinkProblem(data.error ?? reviewLinkProblemMessage("invalid"));
        return;
      }
      if (!response.ok) throw new Error(data.error ?? "Could not submit rating");
      toast.success("Thanks for rating your order.");
      if (usingReviewLink) setReviewDone(true);
      else setOrder((current) => current ? { ...current, rating: data.rating } : current);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit rating");
    } finally {
      setRatingBusy(false);
    }
  }

  const isCancelled = order?.status === "CANCELLED";
  const currentIndex = order ? statusIndex(order.status) : 0;
  // Review-chasing emails link straight here, so when a delivered order is still
  // unrated the rating card goes at the top rather than below the timeline and items.
  const needsRating = order?.status === "DELIVERED" && !order.rating;

  const thanks = <p className="mt-5 flex items-center gap-2 rounded-xl border border-veg/40 bg-white p-4 text-sm font-bold text-veg"><CheckCircle2 size={18} /> Thanks for rating this order.</p>;
  const title = "text-[22px] font-extrabold leading-7 tracking-[-0.02em]";

  return (
    <PageShell className="flex flex-col">
      <SiteNav back={{ href: "/", label: "Back to menu" }} />
      <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-5 sm:px-8 sm:pt-10">
        {!order && (reviewLoading || reviewView) ? (
          reviewView ? (
            <section>
              <p className="font-mono text-sm font-bold text-ink-2">{reviewView.trackingCode}</p>
              <h1 className={title}>{reviewView.restaurantName}</h1>
              {reviewView.items.length ? <p className="mt-1 text-sm leading-6 text-ink-2">{reviewView.items.join(", ")}</p> : null}
              {reviewDone ? thanks : <RatingCard rating={rating} setRating={setRating} busy={ratingBusy} onSubmit={submitRating} />}
              <button type="button" onClick={() => setReviewView(null)} className="mt-3 min-h-11 text-sm font-bold text-brand-deep underline underline-offset-2">Track this order with my passcode</button>
            </section>
          ) : <p className="py-16 text-center text-sm font-bold text-ink-2" role="status">Opening your rating form…</p>
        ) : !order ? (
          <motion.section animate={unlockCard} className="mx-auto max-w-md rounded-[20px] border border-line bg-white p-5 shadow-card sm:p-6">
            <span className="bob grid h-12 w-12 place-items-center rounded-full bg-gold"><LockKeyhole size={20} /></span>
            <h1 className={`${title} mt-3`}>Track your order</h1>
            <p className="mt-1 text-sm leading-6 text-ink-2">Order <span className="font-mono font-bold text-ink">{trackingCode}</span>. Enter the four-digit passcode we sent with your tracking link.</p>
            {linkProblem ? <p role="status" className="mt-3 rounded-xl border border-brand bg-surface p-3 text-sm font-bold leading-5">{linkProblem}</p> : null}
            <form onSubmit={(event) => { event.preventDefault(); if (passcode.length === 4) void verify(); }}>
              <label className="mt-4 block text-sm font-bold">Passcode
                <input className="mt-1.5 h-16 w-full rounded-xl border border-line bg-page px-4 text-center font-mono text-2xl font-bold tracking-[0.45em] outline-none placeholder:text-ink-2/50 focus:border-brand focus:ring-2 focus:ring-brand/20" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="one-time-code" placeholder="0000" value={passcode} onChange={(event) => setPasscode(event.target.value.replace(/\D/g, ""))} />
              </label>
              <button type="submit" disabled={busy || passcode.length !== 4} className="press mt-3 h-14 w-full rounded-xl bg-ink text-[15px] font-extrabold text-surface disabled:bg-off disabled:text-ink-2">{busy ? "Checking…" : "View my order"}</button>
            </form>
            <p className="mt-3 text-xs leading-5 text-ink-2">Can&apos;t find the message? Check your Spam or Junk folder. Keep the passcode private: anyone with it can see this order.</p>
          </motion.section>
        ) : (
          <>
            {celebrate ? (
              <>
                <Confetti />
                <p role="status" className="pop mb-4 rounded-xl bg-gold p-4 text-sm font-semibold leading-5"><b className="block text-[15px] font-extrabold">Payment received, your order is confirmed!</b>We&apos;ve sent this tracking link and your passcode by email and WhatsApp.</p>
              </>
            ) : null}

            {isCancelled ? (
              <section className="rounded-[20px] border border-nonveg/40 bg-white p-5">
                <p className="font-mono text-sm font-bold text-ink-2">{order.trackingCode}</p>
                <h1 className={`${title} mt-1 text-nonveg`}>This order was cancelled</h1>
                <p className="mt-1 text-sm leading-6 text-ink-2">Questions about it are handled on WhatsApp. Message us with your tracking code and the phone number you ordered with.</p>
                <a href={`https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer" className="press mt-4 inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-bold text-surface"><MessageCircle size={17} className="text-gold" /> Message us on WhatsApp</a>
              </section>
            ) : (
              <section aria-label="Order status" className="rise rounded-[20px] bg-ink p-5 text-surface">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-gold">{order.trackingCode}</p>
                    <h1 key={order.status} className={`rise ${title} mt-1`}>{steps[currentIndex].now}</h1>
                    <p className="mt-0.5 text-sm text-surface/75">{steps[currentIndex].helper}</p>
                  </div>
                  {order.status !== "DELIVERED" ? <button type="button" disabled={refreshing} onClick={() => verify(undefined, { refresh: true })} aria-label="Refresh order status" className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 disabled:opacity-50"><RefreshCw size={17} className={refreshing ? "animate-spin" : ""} /></button> : null}
                </div>
                <ol className="mt-5">
                  {steps.map((step, index) => {
                    const done = index < currentIndex || order.status === "DELIVERED";
                    const current = index === currentIndex && !done;
                    return (
                      <li key={step.key} style={{ animationDelay: `${index * 80}ms` }} aria-current={index === currentIndex ? "step" : undefined} className="rise relative flex min-h-11 items-start gap-3 last:min-h-0">
                        {index < steps.length - 1 ? <span aria-hidden="true" className={`absolute left-[9px] top-5 h-[calc(100%-20px)] w-0.5 bg-white/20`}>{done ? <span style={{ animationDelay: `${200 + index * 350}ms` }} className="fill-line block h-full w-full bg-gold" /> : null}</span> : null}
                        <span aria-hidden="true" className={`relative grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${done ? "border-gold bg-gold text-ink" : current ? "border-gold" : "border-white/30"}`}>
                          {done ? <Check size={12} strokeWidth={4} /> : current ? <span className="h-2 w-2 rounded-full bg-gold motion-safe:animate-pulse" /> : null}
                        </span>
                        <span className={`text-[15px] leading-5 ${done || current ? "font-bold" : "text-surface/70"}`}>{step.label}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {needsRating ? <RatingCard rating={rating} setRating={setRating} busy={ratingBusy} onSubmit={submitRating} /> : null}

            <section aria-label="Items" className="reveal mt-7">
              <h2 className="text-lg font-extrabold leading-6">{order.restaurant.name}</h2>
              <ul className="mt-1">{order.items.map((item) => <li key={item.id} className="flex gap-3 border-b border-line py-3 text-sm"><span className="w-7 shrink-0 font-semibold tabular-nums text-ink-2">{item.quantity}×</span><span className="flex-1 font-bold">{item.nameSnapshot}</span><span className="font-bold tabular-nums">{formatPaise(item.linePaise)}</span></li>)}</ul>
              <p className="flex justify-between py-3 text-[15px] font-extrabold"><span>Total</span><span className="tabular-nums">{formatPaise(order.totalPaise)}</span></p>
            </section>

            <section aria-label="Delivery details" className="reveal mt-4">
              <h2 className="text-lg font-extrabold leading-6">Delivery details</h2>
              <dl className="mt-2 grid gap-2 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&_dd]:text-right [&_dd]:font-bold [&_dt]:text-ink-2">
                <div><dt>Delivering to</dt><dd>{order.deliveryType === "HOSTEL" ? `Hostel ${order.hostelBlock}` : "Campus gate"}</dd></div>
                {order.orderSlot ? <div><dt>Delivery</dt><dd>{order.orderSlot === "NIGHT" ? "Evening" : "Afternoon"}</dd></div> : null}
                <div><dt>Name</dt><dd>{order.customerName}</dd></div>
                <div><dt>Contact</dt><dd>{order.customerPhone}</dd></div>
              </dl>
            </section>
            {order.rating ? thanks : null}
          </>
        )}
      </div>
      <SiteFooter />
    </PageShell>
  );
}
