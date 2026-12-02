import assert from "node:assert/strict";
import test from "node:test";
import { PublicError } from "../lib/public-error";
import {
  DEFAULT_SLOT_SETTINGS,
  DEFAULT_SLOT_TIMES,
  assertOrderSlotAvailable,
  isOrderSlotAvailable,
  slotTimesFrom,
  validateSlotTimes
} from "../lib/order-slots";

// 10:30 AM, 12:30 PM and 6:00 PM India time (IST is UTC+5:30).
const at = (hh: number, mm: number) => new Date(Date.UTC(2026, 9, 5, hh, mm) - 330 * 60_000);

test("the default evening slot opens at 6:00 AM and closes at 4:45 PM", () => {
  assert.deepEqual(DEFAULT_SLOT_TIMES.NIGHT, {
    openMinutes: 360,
    cutoffMinutes: 1005,
    deliveryMinutes: 1170,
    openLabel: "Orders open at 6:00 AM",
    cutoffLabel: "Orders close at 4:45 PM",
    deliveryLabel: "Deliver by 7:30 PM"
  });
  assert.equal(validateSlotTimes(DEFAULT_SLOT_SETTINGS), null);
});

test("slotTimesFrom builds evening labels from the saved minutes and ignores unrelated columns", () => {
  const times = slotTimesFrom({ ...DEFAULT_SLOT_SETTINGS, nightOpenMinute: 7 * 60, nightDeliveryMinute: 20 * 60, ordersOpen: true } as never);
  assert.equal(times.NIGHT.openLabel, "Orders open at 7:00 AM");
  assert.equal(times.NIGHT.cutoffLabel, "Orders close at 4:45 PM");
  assert.equal(times.NIGHT.deliveryLabel, "Deliver by 8:00 PM");
  assert.equal(times.AFTERNOON.deliveryLabel, "Deliver by 1:40 PM");
});

test("slotTimesFrom falls back to the defaults for anything missing", () => {
  assert.deepEqual(slotTimesFrom(), DEFAULT_SLOT_TIMES);
  assert.deepEqual(slotTimesFrom({}), DEFAULT_SLOT_TIMES);
  assert.equal(slotTimesFrom({ nightCutoffMinute: 1100 }).NIGHT.openMinutes, 360);
  assert.equal(slotTimesFrom({ nightCutoffMinute: 1100 }).NIGHT.cutoffMinutes, 1100);
});

test("evening delivery is open from its start until just before it closes", () => {
  assert.equal(isOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(5, 59)), false);
  assert.equal(isOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(6, 0)), true);
  assert.equal(isOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(16, 44)), true);
  assert.equal(isOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(16, 45)), false);
  assert.equal(isOrderSlotAvailable("AFTERNOON", DEFAULT_SLOT_TIMES, at(11, 0)), false);

  const later = slotTimesFrom({ nightOpenMinute: 8 * 60, nightCutoffMinute: 17 * 60, nightDeliveryMinute: 19 * 60 });
  assert.equal(isOrderSlotAvailable("NIGHT", later, at(7, 30)), false);
  assert.equal(isOrderSlotAvailable("NIGHT", later, at(8, 0)), true);
});

test("a closed evening slot is refused with the time that applies", () => {
  assert.doesNotThrow(() => assertOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(12, 30)));
  assert.throws(
    () => assertOrderSlotAvailable("AFTERNOON", DEFAULT_SLOT_TIMES, at(12, 30)),
    (error) => error instanceof PublicError && error.message === "Afternoon delivery is no longer available. Evening delivery is the only slot."
  );
  assert.throws(
    () => assertOrderSlotAvailable("NIGHT", DEFAULT_SLOT_TIMES, at(5, 30)),
    (error) => error instanceof PublicError && error.message === "Evening delivery orders open at 6:00 AM."
  );
  const custom = slotTimesFrom({ nightCutoffMinute: 18 * 60, nightDeliveryMinute: 20 * 60 });
  assert.throws(
    () => assertOrderSlotAvailable("NIGHT", custom, at(18, 0)),
    (error) => error instanceof PublicError && error.message === "Evening delivery orders close at 6:00 PM."
  );
});

test("validateSlotTimes accepts sensible evening times", () => {
  assert.equal(validateSlotTimes({ nightOpenMinute: 0, nightCutoffMinute: 1, nightDeliveryMinute: 2 }), null);
  assert.equal(validateSlotTimes({ ...DEFAULT_SLOT_SETTINGS, nightCutoffMinute: 1100, nightDeliveryMinute: 1200 }), null);
});

test("validateSlotTimes explains each way the evening times can be wrong", () => {
  const bad = (patch: Partial<typeof DEFAULT_SLOT_SETTINGS>) => validateSlotTimes({ ...DEFAULT_SLOT_SETTINGS, ...patch });

  assert.match(bad({ nightOpenMinute: 1005 })!, /Evening delivery must open before it stops/);
  assert.match(bad({ nightCutoffMinute: 1170 })!, /before the evening delivery time/);
  assert.match(bad({ nightCutoffMinute: 1200, nightDeliveryMinute: 1200 })!, /before the evening delivery time/);
});

test("validateSlotTimes rejects values outside a day or that are not whole minutes", () => {
  assert.match(bad(-1), /between 12:00 AM and 11:59 PM/);
  assert.match(bad(1440), /between 12:00 AM and 11:59 PM/);
  assert.match(bad(720.5), /between 12:00 AM and 11:59 PM/);
  assert.match(bad(Number.NaN), /between 12:00 AM and 11:59 PM/);

  function bad(minute: number) {
    return validateSlotTimes({ ...DEFAULT_SLOT_SETTINGS, nightOpenMinute: minute })!;
  }
});
