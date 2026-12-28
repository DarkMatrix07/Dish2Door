"use client";

import { AnimatePresence } from "framer-motion";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Check, MailCheck, MapPin, ShoppingBag, Star, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { SiteNav } from "@/components/customer/SiteNav";
import { PageShell } from "@/components/customer/PageShell";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { HostelPicker } from "@/components/customer/HostelPicker";
import { RememberDetails } from "@/components/customer/RememberDetails";
import { SpinWheel } from "@/components/customer/SpinWheel";
import { clearStoredCart, MAX_LINE_QUANTITY, readStoredCart, writeStoredCart, type StoredCartItem } from "@/lib/cart";
import { forgetStoredIdentity, readStoredIdentity, writeStoredIdentity, type CustomerIdentity } from "@/lib/customer-identity";
import { readStoredCampus, writeStoredCampus, type CampusPublic } from "@/lib/customer-campus";
import { formatIndiaMinutes, getIndiaMinutes, type SlotTimes } from "@/lib/order-slots";
import { getCheckoutAttempt, markCheckoutPending, completeCheckoutAttempt, claimCheckout, releaseCheckout, hasPendingCheckout, getPendingCheckout, saveCheckoutProof, completePendingCheckout, markCheckoutTerminal } from "@/lib/checkout-attempt-client";
import { AddControl, Photo } from "@/components/customer/DishParts";
import { Sheet } from "@/components/customer/Sheet";
import { tapFeedback } from "@/lib/cart-feedback";
import { formatPaise } from "@/lib/utils";
import { SUPPORT_WHATSAPP_NUMBER } from "@/lib/whatsapp-order";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function paymentFee(basePaise: number, settings: CampusPublic) {
  return Math.ceil((basePaise * settings.paymentChargePercentBps) / 10_000) + settings.paymentChargeFixedPaise;
}

function discountedUnitPrice(item: StoredCartItem) {
  return Math.round(item.pricePaise * (1 - (item.discountPercent ?? 0) / 100));
}

function loadRazorpayScript() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const fieldClass = "h-12 w-full rounded-xl border border-line bg-white px-4 text-base font-medium outline-none placeholder:text-ink-2/70 focus:border-brand focus:ring-2 focus:ring-brand/20";

export function CartPageClient({
  campuses,
  serverNowMs,
  windowOpenMinute,
  windowCloseMinute,
  slotTimes
}: {
  campuses: CampusPublic[];
  serverNowMs: number;
  windowOpenMinute: number;
  windowCloseMinute: number;
  // For display and the button states only; checkout re-checks against the saved times.
  slotTimes: SlotTimes;
}) {
  // Which campus the customer is ordering for. Fees and hostel availability come from
  // this record; the server re-reads them from the campus code at checkout.
  const [campusCode, setCampusCode] = useState(campuses[0]?.code ?? "");
  const campus = campuses.find((entry) => entry.code === campusCode) ?? campuses[0];
  const [cart, setCart] = useState<StoredCartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const checkoutActive = useRef(false);
  const [rememberContact, setRememberContact] = useState(false);
  const [awaitingCapture, setAwaitingCapture] = useState(false);
  const [expiredCheckout, setExpiredCheckout] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discountPercent: number } | null>(null);
  const [indiaMinutes, setIndiaMinutes] = useState<number | null>(null);
  // Anchor slot cutoffs to the server clock, not the (possibly wrong) device clock.
  // The device clock's rate is fine; only its absolute offset can be off, so we
  // correct by the server-vs-device delta captured once on mount.
  const [clockOffsetMs] = useState(() => serverNowMs - Date.now());
  const [confirmEmailOpen, setConfirmEmailOpen] = useState(false);
  const [customer, setCustomer] = useState({ name: "", email: "", phone: "", deliveryType: "GATE", hostelBlock: "", orderSlot: "NIGHT" });

  // We take the customer's name/phone/email before showing the cart so we can look
  // up their order history and (if they qualify) offer the loyalty discount wheel.
  const [identity, setIdentity] = useState<CustomerIdentity | null>(null);
  const [identityGateOpen, setIdentityGateOpen] = useState(false);
  const [identityDraft, setIdentityDraft] = useState({ name: "", phone: "", email: "", campusCode: "" });
  const [wheelOpen, setWheelOpen] = useState(false);
  // "2 of 3 reviewed orders" — identify already returns this; showing it is what turns
  // the wheel into a reason to rate an order.
  const [spinProgress, setSpinProgress] = useState<{ reviewed: number; required: number; remaining: number } | null>(null);

  useEffect(() => setCart(readStoredCart()), []);
  useEffect(() => setAwaitingCapture(hasPendingCheckout()), []);

  useEffect(() => {
    const sync = () => {
      const stored = readStoredCampus();
      if (stored && campuses.some((entry) => entry.code === stored)) setCampusCode(stored);
    };
    sync();
    // The campus can also be changed from the header.
    window.addEventListener("dish2door-campus-updated", sync);
    return () => window.removeEventListener("dish2door-campus-updated", sync);
  }, [campuses]);

  function chooseCampus(code: string) {
    setCampusCode(code);
    writeStoredCampus(code);
  }

  const evening = slotTimes.NIGHT;
  const eveningClosed = indiaMinutes !== null && (indiaMinutes < evening.openMinutes || indiaMinutes >= evening.cutoffMinutes);

  // Never leave the form on a delivery type this campus can't fulfil.
  useEffect(() => {
    if (campus.hostelDeliveryEnabled) return;
    setCustomer((current) =>
      current.deliveryType === "HOSTEL" ? { ...current, deliveryType: "GATE", hostelBlock: "" } : current
    );
  }, [campus.hostelDeliveryEnabled]);

  async function checkSpinEligibility(who: CustomerIdentity) {
    try {
      const response = await fetch("/api/customer/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(who)
      });
      if (!response.ok) return;
      const data = await response.json();
      setSpinProgress(data.progress && data.progress.remaining > 0 ? data.progress : null);
      if (data.eligible) {
        setWheelOpen(true);
      } else if (data.reward?.couponCode) {
        // Returning winner who hasn't redeemed yet — re-apply their coupon quietly.
        setCoupon({ code: data.reward.couponCode, discountPercent: data.reward.discountPercent });
        setCouponCode(data.reward.couponCode);
      }
    } catch {
      // Eligibility is a bonus; never block checkout if the lookup fails.
    }
  }

  // On first load, restore a known identity (and re-check eligibility) or open the gate.
  useEffect(() => {
    const stored = readStoredIdentity();
    const storedCampus = readStoredCampus();
    const knownCampus = storedCampus && campuses.some((entry) => entry.code === storedCampus) ? storedCampus : "";
    if (stored) {
      setRememberContact(true);
      setIdentity(stored);
      setCustomer((current) => ({ ...current, name: stored.name, email: stored.email, phone: stored.phone }));
      void checkSpinEligibility(stored);
    }
    setIdentityDraft({
      name: stored?.name ?? "",
      phone: stored?.phone ?? "",
      email: stored?.email ?? "",
      campusCode: knownCampus
    });
    // The campus decides the fees, so returning customers who have never picked one
    // still go through this step once.
    // Only when there is something to check out: an empty cart has nothing to price,
    // and a blocking form there just trapped people who tapped "Cart" to look.
    if ((!stored || !knownCampus) && readStoredCart().length) setIdentityGateOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submitIdentity() {
    const name = identityDraft.name.trim();
    const email = identityDraft.email.trim();
    const phone = identityDraft.phone.trim();
    if (name.length < 2) return toast.error("Please enter your name.");
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10))) return toast.error("Enter a valid 10-digit Indian mobile number.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast.error("Enter a valid email address.");
    if (!identityDraft.campusCode) return toast.error("Please choose your campus.");

    chooseCampus(identityDraft.campusCode);
    const who: CustomerIdentity = { name, email, phone };
    writeStoredIdentity(who, { remember: rememberContact });
    setIdentity(who);
    setCustomer((current) => ({ ...current, name, email, phone }));
    setIdentityGateOpen(false);
    void checkSpinEligibility(who);
  }

  function applyWheelReward(reward: { discountPercent: number; couponCode: string }) {
    setCoupon({ code: reward.couponCode, discountPercent: reward.discountPercent });
    setCouponCode(reward.couponCode);
    setWheelOpen(false);
    toast.success(`${reward.discountPercent}% off applied to your order!`);
  }

  useEffect(() => {
    const updateIndiaTime = () => setIndiaMinutes(getIndiaMinutes(new Date(Date.now() + clockOffsetMs)));
    updateIndiaTime();
    const timer = window.setInterval(updateIndiaTime, 30_000);
    return () => window.clearInterval(timer);
  }, [clockOffsetMs]);

  useEffect(() => {
    if (indiaMinutes === null) return;
    const open = indiaMinutes >= slotTimes.NIGHT.openMinutes && indiaMinutes < slotTimes.NIGHT.cutoffMinutes;
    setCustomer((current) => {
      if (open && current.orderSlot !== "NIGHT") return { ...current, orderSlot: "NIGHT" };
      if (!open && current.orderSlot) return { ...current, orderSlot: "" };
      return current;
    });
  }, [indiaMinutes, slotTimes]);

  function persist(nextCart: StoredCartItem[]) {
    setCart(nextCart);
    writeStoredCart(nextCart);
  }

  function updateQty(id: string, delta: number) {
    const line = cart.find((item) => item.id === id);
    if (line && delta > 0 && line.quantity + delta > MAX_LINE_QUANTITY) {
      toast.error(`You can order up to ${MAX_LINE_QUANTITY} of one item.`, { id: "line-quantity-cap" });
      return;
    }
    persist(cart.map((item) => item.id === id ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0));
    tapFeedback();
  }

  function emptyCart() {
    const previous = cart;
    clearStoredCart();
    setCart([]);
    // One mis-tap on "Clear cart" used to throw the whole order away.
    toast("Cart cleared", { action: { label: "Undo", onClick: () => persist(previous) } });
  }

  const totals = useMemo(() => {
    const subtotalPaise = cart.reduce((total, item) => total + discountedUnitPrice(item) * item.quantity, 0);
    const couponDiscountPaise = coupon ? Math.round((subtotalPaise * coupon.discountPercent) / 100) : 0;
    const hostelFeePaise = customer.deliveryType === "HOSTEL" ? campus.hostelDeliveryFeePaise : 0;
    const basePaise = Math.max(0, subtotalPaise - couponDiscountPaise) + campus.platformFeePaise + hostelFeePaise;
    const paymentFeePaise = paymentFee(basePaise, campus);
    return { subtotalPaise, couponDiscountPaise, hostelFeePaise, paymentFeePaise, totalPaise: basePaise + paymentFeePaise };
  }, [cart, coupon, customer.deliveryType, campus]);

  async function applyCoupon() {
    if (!couponCode.trim()) return;
    try {
      const response = await fetch("/api/coupons/validate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: couponCode.trim(), phone: customer.phone || identity?.phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Coupon not valid");
      setCoupon(data);
      toast.success(`${data.code} applied`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Coupon not valid");
    }
  }

  function removeCoupon() {
    setCoupon(null);
    setCouponCode("");
  }

  const orderingClosed = indiaMinutes !== null && (indiaMinutes < windowOpenMinute || indiaMinutes >= windowCloseMinute);

  function validateCheckoutDetails(): boolean {
    if (checkoutActive.current) return false;
    if (indiaMinutes === null || orderingClosed) { toast.error(`Ordering is open between ${formatIndiaMinutes(windowOpenMinute)} and ${formatIndiaMinutes(windowCloseMinute)}.`); return false; }
    if (awaitingCapture || hasPendingCheckout()) { toast.message("A payment is already being captured. Don't pay again. Your passcode will arrive by email and WhatsApp."); return false; }
    if (!cart.length) { toast.error("Your cart is empty."); return false; }
    if (!customer.name || !customer.email || !customer.phone) { toast.error("Name, email, and phone are required."); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) { toast.error("Enter a valid email address."); return false; }
    if (customer.deliveryType === "HOSTEL" && !campus.hostelDeliveryEnabled) { toast.error("Hostel delivery is coming soon. Please choose campus gate pickup."); return false; }
    if (customer.deliveryType === "HOSTEL" && !customer.hostelBlock) { toast.error("Hostel block is required for hostel delivery."); return false; }
    if (!customer.orderSlot) { toast.error(`Evening delivery orders are taken from ${formatIndiaMinutes(evening.openMinutes)} to ${formatIndiaMinutes(evening.cutoffMinutes)}.`); return false; }
    return true;
  }

  function reviewEmailBeforePayment() {
    if (validateCheckoutDetails()) setConfirmEmailOpen(true);
  }

  async function checkPaymentStatus() {
    const pending = getPendingCheckout();
    if (!pending || checkingPayment) return;
    setCheckingPayment(true);
    try {
      if (pending.proof) {
        const verifiedResponse = await fetch("/api/orders/verify-payment", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pending.proof)
        });
        const verified = await verifiedResponse.json();
        if (verifiedResponse.ok && verified.trackingCode) {
          completePendingCheckout();
          clearStoredCart();
          window.location.href = `/orders/${verified.trackingCode}`;
          return;
        }
        if (verified.status === "refund_pending") {
          markCheckoutTerminal();
          setAwaitingCapture(false);
          toast.message("This payment needs a refund review. Please contact support; don't pay again for this order.");
          return;
        }
      }
      const response = await fetch("/api/orders/create-payment", {
        headers: { "Idempotency-Key": pending.key, "Checkout-Capability": pending.capability },
        cache: "no-store"
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not check payment yet.");
      if (result.status === "confirmed" && result.trackingCode) {
        completePendingCheckout();
        clearStoredCart();
        window.location.href = `/orders/${result.trackingCode}`;
      } else if (result.status === "refund_pending") {
        markCheckoutTerminal();
        setAwaitingCapture(false);
        toast.message("This payment needs a refund review. Please contact support; don't pay again for this order.");
      } else if (result.status === "cancelled") {
        completePendingCheckout();
        setAwaitingCapture(false);
        setExpiredCheckout(false);
        toast.message("The previous checkout was cancelled. You can start again.");
      } else if (result.status === "expired" && !pending.proof) {
        setExpiredCheckout(true);
        toast.message("This unpaid checkout has expired. Cancel it below to start again. If money was deducted, contact support instead.");
      } else {
        setExpiredCheckout(false);
        toast.message("Payment is still being confirmed. Please check again shortly; don't pay again.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not check payment yet.");
    } finally {
      setCheckingPayment(false);
    }
  }

  async function cancelExpiredCheckout() {
    const pending = getPendingCheckout();
    // The button itself reads "No money was deducted — start again", so it is the
    // confirmation; a native confirm() on top of it only added an ugly second step.
    if (!pending || checkingPayment || !expiredCheckout) return;
    setCheckingPayment(true);
    try {
      const response = await fetch("/api/orders/create-payment", {
        method: "DELETE", headers: { "Idempotency-Key": pending.key, "Checkout-Capability": pending.capability }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not cancel this checkout.");
      completePendingCheckout();
      setAwaitingCapture(false);
      setExpiredCheckout(false);
      toast.success("Old checkout cancelled. Tap Pay securely to start a fresh payment.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel this checkout.");
    } finally {
      setCheckingPayment(false);
    }
  }

  // A 409 on a retried cart means the saved attempt's order can no longer be paid.
  // Usually it simply timed out: the customer closed Razorpay and came back more than
  // five minutes later, having never paid. Ask the server what actually happened
  // instead of assuming "payment confirmation pending" and locking the Pay button.
  async function resolveConflictedAttempt(attempt: Awaited<ReturnType<typeof getCheckoutAttempt>>, owner: string | null) {
    let status: string | undefined;
    let trackingCode: string | undefined;
    try {
      const response = await fetch("/api/orders/create-payment", {
        headers: { "Idempotency-Key": attempt.key, "Checkout-Capability": attempt.capability },
        cache: "no-store"
      });
      const result = await response.json();
      if (response.ok) { status = result.status; trackingCode = result.trackingCode; }
    } catch { /* Unknown state: fall through to the cautious default below. */ }

    if (status === "confirmed" && trackingCode) {
      completeCheckoutAttempt(attempt);
      clearStoredCart();
      window.location.href = `/orders/${trackingCode}`;
      return true;
    }
    if (status === "cancelled") {
      completeCheckoutAttempt(attempt);
      toast.message("Your earlier checkout was closed. Tap Pay securely to start a fresh payment.");
      return true;
    }
    markCheckoutPending(attempt, owner ?? undefined);
    if (status === "refund_pending") {
      markCheckoutTerminal();
      toast.message("This payment needs a refund review. Please contact support; don't pay again for this order.");
      return true;
    }
    setAwaitingCapture(true);
    if (status === "expired") {
      setExpiredCheckout(true);
      return true;
    }
    return false;
  }

  async function checkout() {
    if (!validateCheckoutDetails()) return;
    setConfirmEmailOpen(false);

    checkoutActive.current = true;
    setBusy(true);
    let modalOpened = false;
    let checkoutOwner: string | null = null;
    try {
      checkoutOwner = await claimCheckout();
      if (!checkoutOwner) { toast.message("A checkout is already open in this browser. Finish or close it before trying again."); return; }
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error("Razorpay checkout could not load");
      const body = JSON.stringify({ customer: { ...customer, couponCode: coupon?.code, campusCode: campus.code }, items: cart.map((item) => item.kind === "combo" && item.comboId ? { comboId: item.comboId, quantity: item.quantity } : { menuItemId: item.id, quantity: item.quantity }) });
      const attempt = await getCheckoutAttempt(body);
      if (attempt.terminal) {
        toast.message("This checkout cannot be paid again. Please contact support about the previous payment.");
        return;
      }
      if (attempt.pending) {
        markCheckoutPending(attempt, checkoutOwner);
        setAwaitingCapture(true);
        toast.message("Your previous payment is still being confirmed. Check your email or contact support; don't pay again.");
        return;
      }
      const response = await fetch("/api/orders/create-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.key, "Checkout-Capability": attempt.capability },
        body
      });
      const payment = await response.json();
      if (!response.ok) {
        if (response.status === 409 && await resolveConflictedAttempt(attempt, checkoutOwner)) return;
        throw new Error(payment.error ?? "Could not start payment");
      }
      writeStoredIdentity({ name: customer.name.trim(), email: customer.email.trim(), phone: customer.phone.trim() }, { remember: rememberContact });

      // Test site only: the server already placed and confirmed the order, no payment.
      if (payment.testPlaced && payment.trackingCode) {
        completeCheckoutAttempt(attempt);
        clearStoredCart();
        if (payment.passcode) {
          window.sessionStorage.setItem(`dish2door_passcode_${payment.trackingCode}`, payment.passcode);
          toast.success(`Test order placed. Passcode: ${payment.passcode}`);
        }
        window.location.href = `/orders/${payment.trackingCode}`;
        return;
      }

      new window.Razorpay({
        key: payment.razorpayKeyId,
        amount: payment.amountPaise,
        currency: "INR",
        name: "Dish2Door",
        description: cart[0]?.restaurantName,
        order_id: payment.razorpayOrderId,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone },
        modal: { ondismiss: () => { if (checkoutOwner) releaseCheckout(checkoutOwner); checkoutActive.current = false; setBusy(false); } },
        handler: async (result: Record<string, string>) => {
          markCheckoutPending(attempt, checkoutOwner ?? undefined);
          saveCheckoutProof({ razorpayOrderId: result.razorpay_order_id, razorpayPaymentId: result.razorpay_payment_id, razorpaySignature: result.razorpay_signature });
          setAwaitingCapture(true);
          try {
          const payload = { orderId: payment.orderId, razorpayOrderId: result.razorpay_order_id, razorpayPaymentId: result.razorpay_payment_id, razorpaySignature: result.razorpay_signature };
          let verifyResponse: Response | null = null;
          let verified: { error?: string; status?: string; passcode?: string; trackingCode?: string } = {};
          for (let attempt = 0; attempt < 4; attempt += 1) {
            verifyResponse = await fetch("/api/orders/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
            verified = await verifyResponse.json();
            if (verifyResponse.status !== 202 && verified.status !== "pending") break;
            await new Promise((resolve) => setTimeout(resolve, 2000));
          }
          if (!verifyResponse) return;
          if (verifyResponse.status === 202 || verified.status === "pending") {
            setAwaitingCapture(true);
            toast.message("Payment is being captured. Don't pay again. Your passcode will arrive by email and WhatsApp.");
            return;
          }
          if (!verifyResponse.ok) {
            if (verified.status === "refund_pending") { markCheckoutTerminal(); setAwaitingCapture(false); }
            toast.error(verified.error ?? "Payment verification failed. Please contact support; don't pay again.");
            return;
          }
          completeCheckoutAttempt(attempt);
          clearStoredCart();
          if (verified.passcode) {
            window.sessionStorage.setItem(`dish2door_passcode_${verified.trackingCode}`, verified.passcode);
            toast.success(`Order confirmed. Passcode: ${verified.passcode}`);
          } else {
            toast.success("Order confirmed. Your passcode has been sent by email and WhatsApp.");
          }
          window.location.href = `/orders/${verified.trackingCode}`;
          } catch {
            toast.message("We couldn't confirm payment yet. Check your email or contact support; don't pay again.");
          } finally {
            checkoutActive.current = false;
            setBusy(false);
          }
        }
      }).open();
      modalOpened = true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout failed");
    } finally {
      if (!modalOpened) { if (checkoutOwner) releaseCheckout(checkoutOwner); checkoutActive.current = false; setBusy(false); }
    }
  }

  const closedNow = orderingClosed || eveningClosed;
  const payDisabled = busy || awaitingCapture || closedNow;
  const payLabel = awaitingCapture ? (expiredCheckout ? "Checkout timed out" : "Payment pending") : busy ? "Starting payment…" : closedNow ? "Ordering closed" : "Pay securely";
  const payButton = (className: string) => (
    <button type="button" disabled={payDisabled} onClick={reviewEmailBeforePayment} className={`press ${payDisabled ? "" : "shine"} flex h-14 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-[15px] font-extrabold text-surface disabled:cursor-not-allowed disabled:bg-off disabled:text-ink-2 ${className}`}>
      {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-ink" aria-hidden="true" /> : null}{payLabel}
    </button>
  );
  const heading = "text-lg font-extrabold leading-6";

  return (
    <PageShell>
      <SiteNav campuses={campuses} back={{ href: "/", label: "Continue browsing" }} />
      <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-4 sm:px-8 lg:pb-16 lg:pt-8">
        <Link href="/" transitionTypes={["nav-back"]} className="hidden min-h-11 items-center gap-2 text-sm font-bold text-ink-2 hover:text-brand-deep sm:inline-flex"><ArrowLeft size={16} /> Continue browsing</Link>
        <h1 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em] sm:text-[32px] sm:leading-[38px]">Your cart</h1>

        {awaitingCapture ? (
          <section role="status" className="mt-4 max-w-2xl rounded-xl border border-brand bg-white p-4">
            <h2 className="flex items-center gap-2 text-[15px] font-extrabold"><AlertTriangle size={17} className="shrink-0 text-brand" /> {expiredCheckout ? "Your last payment window timed out" : "We're confirming your last payment"}</h2>
            {expiredCheckout ? (
              <>
                <p className="mt-1 text-sm leading-6 text-ink-2">If no money left your account, start a fresh payment. If money was deducted, don&apos;t pay again. Message us and we&apos;ll sort it out.</p>
                <button type="button" disabled={checkingPayment} onClick={cancelExpiredCheckout} className="press mt-3 min-h-12 w-full rounded-xl bg-ink px-4 text-sm font-bold text-surface disabled:opacity-50">{checkingPayment ? "Cancelling…" : "No money was deducted, start again"}</button>
                <a href={`https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer" className="mt-1 flex min-h-11 items-center justify-center text-sm font-bold text-brand-deep underline underline-offset-2">Money was deducted? Message us on WhatsApp</a>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm leading-6 text-ink-2">Please don&apos;t pay again. Your passcode will arrive by email and WhatsApp.</p>
                <button type="button" disabled={checkingPayment} onClick={checkPaymentStatus} className="press mt-3 min-h-12 w-full rounded-xl border border-ink bg-white px-4 text-sm font-bold disabled:opacity-50">{checkingPayment ? "Checking payment…" : "Check payment status"}</button>
              </>
            )}
          </section>
        ) : null}

        {!cart.length ? (
          <section className="rise mt-2">
            <span aria-hidden="true" className="bob mb-5 mt-5 grid h-20 w-20 place-items-center rounded-full bg-gold"><ShoppingBag size={32} /></span>
            <p className="text-sm leading-6 text-ink-2">Nothing here yet. Pick a kitchen and add a few favourites.</p>
            <Link href="/" transitionTypes={["nav-back"]} className="press mt-4 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-sm font-bold text-surface">Browse kitchens</Link>
          </section>
        ) : (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-7">
              <section aria-label="Items">
                <div className="flex items-center justify-between gap-3">
                  <h2 className={heading}>From {cart[0]?.restaurantName}</h2>
                  <button type="button" onClick={emptyCart} className="min-h-11 shrink-0 text-sm font-bold text-ink-2 underline underline-offset-2 hover:text-ink">Clear cart</button>
                </div>
                <ul>
                  {cart.map((item) => (
                    <li key={item.id} className="rise flex items-center gap-3 border-b border-line py-3">
                      <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-tint"><Photo src={item.imageUrl} alt="" width={64} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold leading-5">{item.name}</span>
                        {item.kind === "combo" && item.description ? <span className="line-clamp-2 text-xs leading-4 text-ink-2">{item.description}</span> : null}
                        <span className="mt-0.5 flex items-center gap-1.5 text-[15px] font-extrabold tabular-nums">{formatPaise(discountedUnitPrice(item) * item.quantity)}{item.discountPercent ? <s className="text-xs font-semibold text-ink-2">{formatPaise(item.pricePaise * item.quantity)}</s> : null}</span>
                      </span>
                      <AddControl className="w-[100px] shrink-0" quantity={item.quantity} label={item.name} onAdd={() => undefined} onStep={(delta) => updateQty(item.id, delta)} />
                    </li>
                  ))}
                </ul>
                <Link href={`/kitchen/${cart[0]?.restaurantId}`} transitionTypes={["nav-back"]} className="inline-flex min-h-11 items-center text-sm font-bold text-brand-deep">Add more from this kitchen</Link>
              </section>

              <section aria-label="Delivery" className="reveal">
                <h2 className={heading}>Where should we bring it?</h2>
                <p className="mt-0.5 text-sm text-ink-2">Evening delivery, by {formatIndiaMinutes(evening.deliveryMinutes)}.</p>
                {campuses.length > 1 ? (
                  <div role="group" aria-label="Your campus" className="mt-3 flex flex-wrap gap-2">
                    {campuses.map((entry) => <button key={entry.code} type="button" aria-pressed={entry.code === campus.code} onClick={() => chooseCampus(entry.code)} className={`press h-11 rounded-full border px-4 text-sm font-bold ${entry.code === campus.code ? "border-ink bg-ink text-surface" : "border-line bg-white text-ink-2"}`}>{entry.name}</button>)}
                  </div>
                ) : null}
                <div role="group" aria-label="Delivery type" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-tint p-1">
                  {[{ value: "GATE", title: "Campus gate" }, { value: "HOSTEL", title: "Your hostel" }].map((option) => {
                    // Hostel delivery is switched off per campus until that campus has
                    // delivery staff; the option stays visible so customers know it's planned.
                    const locked = option.value === "HOSTEL" && !campus.hostelDeliveryEnabled;
                    const selected = customer.deliveryType === option.value;
                    return (
                      <button key={option.value} type="button" disabled={locked} aria-pressed={selected} onClick={() => setCustomer({ ...customer, deliveryType: option.value, hostelBlock: option.value === "HOSTEL" ? customer.hostelBlock : "" })} className={`press min-h-12 rounded-lg px-2 text-sm font-bold ${selected ? "bg-white shadow-card" : "text-ink-2"}`}>
                        {option.title}{locked ? <span className="block text-xs font-semibold">Coming soon</span> : null}
                      </button>
                    );
                  })}
                </div>
                {customer.deliveryType === "HOSTEL"
                  ? <div className="mt-3"><HostelPicker value={customer.hostelBlock} onChange={(hostelBlock) => setCustomer({ ...customer, hostelBlock })} /></div>
                  : <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2"><MapPin size={15} className="text-brand" /> Meet us at the {campus.name} gate.</p>}
              </section>

              <section aria-label="Your details" className="reveal">
                <h2 className={heading}>Your details</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-bold">Full name<input className={`${fieldClass} mt-1.5`} autoComplete="name" value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} /></label>
                  <label className="text-sm font-bold">Phone number<input className={`${fieldClass} mt-1.5`} inputMode="tel" autoComplete="tel" value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} placeholder="10-digit number" /></label>
                  <label className="text-sm font-bold sm:col-span-2">Email address<input className={`${fieldClass} mt-1.5`} type="email" autoComplete="email" value={customer.email} onChange={(event) => setCustomer({ ...customer, email: event.target.value })} placeholder="you@example.com" /></label>
                </div>
                {rememberContact ? <button type="button" className="min-h-11 text-sm font-bold text-ink-2 underline underline-offset-2" onClick={() => { forgetStoredIdentity(); setRememberContact(false); toast.success("Saved contact details removed from this device."); }}>Forget my saved details on this device</button> : null}
              </section>
            </div>

            <aside aria-label="Bill" className="h-fit rounded-xl border border-line bg-white p-4 shadow-card lg:sticky lg:top-[80px]">
              {coupon ? (
                <div className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-veg/40 pl-3">
                  <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-veg"><Check size={16} className="shrink-0" /><span className="truncate">{coupon.code} · {coupon.discountPercent}% off</span></span>
                  <button type="button" aria-label={`Remove coupon ${coupon.code}`} onClick={removeCoupon} className="press grid h-11 w-11 shrink-0 place-items-center text-ink-2"><X size={16} /></button>
                </div>
              ) : (
                <>
                  <label htmlFor="cart-coupon" className="text-sm font-bold">Have a coupon?</label>
                  <div className="mt-1.5 flex gap-2">
                    <input id="cart-coupon" className={`${fieldClass} min-w-0 uppercase placeholder:normal-case`} value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void applyCoupon(); } }} placeholder="Enter code" autoComplete="off" />
                    <button type="button" onClick={applyCoupon} className="press h-12 shrink-0 rounded-xl border border-ink px-4 text-sm font-bold">Apply</button>
                  </div>
                </>
              )}
              {spinProgress && !coupon ? (
                <div className="mt-3 rounded-xl bg-tint p-3">
                  <p className="flex items-center gap-2 text-sm font-bold"><Star size={14} className="fill-gold text-brand" /> {spinProgress.remaining === 1 ? "1 more review unlocks a spin" : `${spinProgress.remaining} more reviews unlock a spin`}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={spinProgress.required} aria-valuenow={spinProgress.reviewed} aria-label="Reviews towards your next spin"><span style={{ width: `${(spinProgress.reviewed / spinProgress.required) * 100}%` }} className="block h-full rounded-full bg-brand" /></div>
                  <p className="mt-1.5 text-xs leading-4 text-ink-2">Rate delivered orders from their tracking link to earn a discount spin.</p>
                </div>
              ) : null}
              <h2 className={`${heading} mt-5`}>Bill</h2>
              <dl className="mt-2 grid gap-2 text-sm [&>div]:flex [&>div]:justify-between [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-ink-2">
                <div><dt>Items</dt><dd>{formatPaise(totals.subtotalPaise)}</dd></div>
                {totals.couponDiscountPaise ? <div><dt>Coupon discount</dt><dd className="text-veg">−{formatPaise(totals.couponDiscountPaise)}</dd></div> : null}
                <div><dt>Platform fee</dt><dd>{formatPaise(campus.platformFeePaise)}</dd></div>
                {customer.deliveryType === "HOSTEL" ? <div><dt>Hostel delivery</dt><dd>{formatPaise(totals.hostelFeePaise)}</dd></div> : null}
                <div><dt>Payment handling</dt><dd>{formatPaise(totals.paymentFeePaise)}</dd></div>
                <div className="border-t border-line pt-3 text-[15px]"><dt className="font-extrabold !text-ink">Total</dt><dd className="!font-extrabold">{formatPaise(totals.totalPaise)}</dd></div>
              </dl>
              {payButton("mt-4 w-full max-lg:hidden")}
              <p className="mt-3 text-xs leading-5 text-ink-2">{closedNow ? `We take orders from ${formatIndiaMinutes(Math.max(windowOpenMinute, evening.openMinutes))} to ${formatIndiaMinutes(Math.min(windowCloseMinute, evening.cutoffMinutes))}.` : "After payment, your tracking link and private 4-digit passcode are sent by WhatsApp and email."}</p>
            </aside>
          </div>
        )}
      </div>

      {cart.length ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-4">
            <p className="shrink-0 text-xs font-semibold leading-4 text-ink-2">Total<span className="block text-lg font-extrabold leading-6 tabular-nums text-ink">{formatPaise(totals.totalPaise)}</span></p>
            {payButton("flex-1")}
          </div>
        </div>
      ) : null}

      <Sheet open={confirmEmailOpen} onClose={() => setConfirmEmailOpen(false)} label="Is your email correct?">
        <div className="px-4 pb-5 pt-2 sm:px-6">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-gold"><MailCheck size={21} /></span>
          <h2 className="mt-3 text-[22px] font-extrabold leading-7 tracking-[-0.02em]">Is your email correct?</h2>
          <p className="mt-1 text-sm leading-6 text-ink-2">Your tracking link and private four-digit passcode go to this address. If it doesn&apos;t arrive, check your Spam or Junk folder.</p>
          <p className="mt-3 break-all rounded-xl border border-line bg-white p-4 text-base font-bold">{customer.email.trim()}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" disabled={busy || awaitingCapture} onClick={checkout} className="press h-14 rounded-xl bg-ink text-[15px] font-extrabold text-surface disabled:opacity-50 sm:order-2">Yes, continue</button>
            <button type="button" onClick={() => setConfirmEmailOpen(false)} className="press h-14 rounded-xl border border-ink text-[15px] font-bold">Edit email</button>
          </div>
        </div>
      </Sheet>

      <Sheet open={identityGateOpen} label="Your details">
        <form className="grid gap-3 p-4 sm:p-6" onSubmit={(event) => { event.preventDefault(); submitIdentity(); }}>
          <div>
            <Link href="/" transitionTypes={["nav-back"]} className="-mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink-2"><ArrowLeft size={15} /> Back to menu</Link>
            <h2 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em]">Who is this order for?</h2>
            <p className="mt-1 text-sm leading-5 text-ink-2">We send your tracking link here, and regulars sometimes unlock a surprise.</p>
          </div>
          {campuses.length > 1 ? (
            <div role="group" aria-label="Your campus">
              <p className="text-sm font-bold">Your campus</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {campuses.map((entry) => {
                  const picked = identityDraft.campusCode === entry.code;
                  return <button key={entry.code} type="button" aria-pressed={picked} onClick={() => setIdentityDraft({ ...identityDraft, campusCode: entry.code })} className={`press h-11 rounded-full border px-4 text-sm font-bold ${picked ? "border-ink bg-ink text-surface" : "border-line bg-white"}`}>{entry.name}</button>;
                })}
              </div>
            </div>
          ) : null}
          <label className="text-sm font-bold">Full name<input className={`${fieldClass} mt-1.5`} autoComplete="name" value={identityDraft.name} onChange={(event) => setIdentityDraft({ ...identityDraft, name: event.target.value })} /></label>
          <label className="text-sm font-bold">Phone number<input className={`${fieldClass} mt-1.5`} inputMode="tel" autoComplete="tel" value={identityDraft.phone} onChange={(event) => setIdentityDraft({ ...identityDraft, phone: event.target.value })} placeholder="10-digit number" /></label>
          <label className="text-sm font-bold">Email address<input className={`${fieldClass} mt-1.5`} type="email" autoComplete="email" value={identityDraft.email} onChange={(event) => setIdentityDraft({ ...identityDraft, email: event.target.value })} placeholder="you@example.com" /></label>
          <RememberDetails checked={rememberContact} onChange={(checked) => { setRememberContact(checked); if (!checked) forgetStoredIdentity(); }} />
          <button type="submit" className="press h-14 rounded-xl bg-ink text-[15px] font-extrabold text-surface">Continue to cart</button>
        </form>
      </Sheet>

      <AnimatePresence>
        {wheelOpen && identity ? (
          <SpinWheel identity={identity} onWin={applyWheelReward} onClose={() => setWheelOpen(false)} />
        ) : null}
      </AnimatePresence>

      <SiteFooter barSpace={cart.length ? "pb-28 lg:pb-6" : ""} />
    </PageShell>
  );
}
