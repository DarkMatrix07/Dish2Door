import { PublicError } from "@/lib/public-error";
import type { OrderSlot } from "@prisma/client";

const INDIA_TIME_ZONE = "Asia/Kolkata";

// Evening delivery is the only slot new orders can use. Times are minutes after midnight,
// India time. Afternoon columns remain so orders already placed still print their old time.
export type SlotTimeSettings = {
  nightOpenMinute: number;
  nightCutoffMinute: number;
  nightDeliveryMinute: number;
  afternoonCutoffMinute?: number;
  afternoonDeliveryMinute?: number;
};

export type SlotTime = {
  openMinutes: number;
  cutoffMinutes: number;
  deliveryMinutes: number;
  openLabel: string;
  cutoffLabel: string;
  deliveryLabel: string;
};
export type SlotTimes = Record<OrderSlot, SlotTime>;

// Evening orders open at 6:00 AM and stop at 4:45 PM. Food is promised by 7:30 PM.
// Afternoon numbers are only for labelling orders that were placed before that slot was removed.
export const DEFAULT_SLOT_SETTINGS: SlotTimeSettings = {
  nightOpenMinute: 6 * 60,
  nightCutoffMinute: 16 * 60 + 45,
  nightDeliveryMinute: 19 * 60 + 30,
  afternoonCutoffMinute: 12 * 60,
  afternoonDeliveryMinute: 13 * 60 + 40
};

// Pure and importable from client components. Accepts a partial object so callers that fall
// back to placeholder settings (database unreachable) still get the default times.
export function slotTimesFrom(settings: Partial<SlotTimeSettings> = {}): SlotTimes {
  const s = { ...DEFAULT_SLOT_SETTINGS, ...settings };
  const kept = (cutoffMinutes: number, deliveryMinutes: number): SlotTime => ({
    openMinutes: 0,
    cutoffMinutes,
    deliveryMinutes,
    openLabel: "",
    cutoffLabel: `Order before ${formatIndiaMinutes(cutoffMinutes)}`,
    deliveryLabel: `Deliver by ${formatIndiaMinutes(deliveryMinutes)}`
  });
  return {
    AFTERNOON: kept(s.afternoonCutoffMinute ?? DEFAULT_SLOT_SETTINGS.afternoonCutoffMinute!, s.afternoonDeliveryMinute ?? DEFAULT_SLOT_SETTINGS.afternoonDeliveryMinute!),
    NIGHT: {
      openMinutes: s.nightOpenMinute,
      cutoffMinutes: s.nightCutoffMinute,
      deliveryMinutes: s.nightDeliveryMinute,
      openLabel: `Orders open at ${formatIndiaMinutes(s.nightOpenMinute)}`,
      cutoffLabel: `Orders close at ${formatIndiaMinutes(s.nightCutoffMinute)}`,
      deliveryLabel: `Deliver by ${formatIndiaMinutes(s.nightDeliveryMinute)}`
    }
  };
}

export const DEFAULT_SLOT_TIMES: SlotTimes = slotTimesFrom();

// Plain-English reason the evening times can't be saved, or null. Run on the server before
// saving and in the settings page before the button is pressed.
export function validateSlotTimes(times: SlotTimeSettings): string | null {
  const all = [times.nightOpenMinute, times.nightCutoffMinute, times.nightDeliveryMinute];
  if (all.some((minute) => !Number.isInteger(minute) || minute < 0 || minute > 1439)) {
    return "Slot times must be a time of day between 12:00 AM and 11:59 PM.";
  }
  if (times.nightOpenMinute >= times.nightCutoffMinute) {
    return "Evening delivery must open before it stops taking orders.";
  }
  if (times.nightCutoffMinute >= times.nightDeliveryMinute) {
    return "Customers must finish ordering before the evening delivery time.";
  }
  return null;
}

export function getIndiaMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: INDIA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function isOrderSlotAvailable(slot: OrderSlot, times: SlotTimes, date = new Date()) {
  if (slot !== "NIGHT") return false;
  const now = getIndiaMinutes(date);
  const evening = times.NIGHT;
  return now >= evening.openMinutes && now < evening.cutoffMinutes;
}

// Daily ordering window (blocks overnight ordering). Non-wrapping: open <= now < close.
export function isWithinOrderingWindow(openMinute: number, closeMinute: number, date = new Date()) {
  const now = getIndiaMinutes(date);
  return now >= openMinute && now < closeMinute;
}

export function formatIndiaMinutes(minutes: number) {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h < 12 ? "AM" : "PM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function assertOrderingWindowOpen(openMinute: number, closeMinute: number, date = new Date()) {
  if (!isWithinOrderingWindow(openMinute, closeMinute, date)) {
    throw new PublicError(`Ordering is open between ${formatIndiaMinutes(openMinute)} and ${formatIndiaMinutes(closeMinute)}.`);
  }
}

export function assertOrderSlotAvailable(slot: OrderSlot, times: SlotTimes, date = new Date()) {
  if (slot !== "NIGHT") {
    throw new PublicError("Afternoon delivery is no longer available. Evening delivery is the only slot.");
  }
  if (!isOrderSlotAvailable(slot, times, date)) {
    const now = getIndiaMinutes(date);
    const evening = times.NIGHT;
    if (now < evening.openMinutes) {
      throw new PublicError(`Evening delivery orders open at ${formatIndiaMinutes(evening.openMinutes)}.`);
    }
    throw new PublicError(`Evening delivery orders close at ${formatIndiaMinutes(evening.cutoffMinutes)}.`);
  }
}
