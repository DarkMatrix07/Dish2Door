"use client";

import { useSyncExternalStore } from "react";
import { CAMPUS_STORAGE_KEY, readStoredCampus, type CampusPublic } from "@/lib/customer-campus";

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === CAMPUS_STORAGE_KEY) onChange(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener("dish2door-campus-updated", onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("dish2door-campus-updated", onChange);
  };
}

// The campus saved on this device, shared by the header and every page so changing it in
// one place changes it everywhere. `ready` is false during the server render, before the
// device has been read; `chosen` is false until the customer has actually picked one.
export function useCampus(campuses: CampusPublic[]) {
  const stored = useSyncExternalStore<string | null | undefined>(subscribe, readStoredCampus, () => undefined);
  const saved = campuses.find((entry) => entry.code === stored) ?? null;
  return { campus: saved ?? campuses[0] ?? null, chosen: saved !== null, ready: stored !== undefined };
}
