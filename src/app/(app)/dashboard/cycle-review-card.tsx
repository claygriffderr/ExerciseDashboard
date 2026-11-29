"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const key = (cycleId: string) => `cycle-review-dismissed:${cycleId}`;
const listeners = new Set<() => void>();
const memory = new Set<string>();

function isDismissed(cycleId: string): boolean {
  if (memory.has(cycleId)) return true;
  try {
    return localStorage.getItem(key(cycleId)) === "1";
  } catch {
    return false;
  }
}

function dismiss(cycleId: string) {
  memory.add(cycleId);
  try {
    localStorage.setItem(key(cycleId), "1");
  } catch {
    // Storage can be blocked; the card stays hidden for this visit.
  }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** The end-of-cycle card, hidden for good once dismissed on this device. */
export function CycleReviewCard({ cycleId, children }: { cycleId: string; children: ReactNode }) {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => isDismissed(cycleId),
    () => false,
  );
  if (dismissed) return null;
  return (
    <section className="mt-6 rounded-2xl border border-accent/40 bg-accent/5 p-6">
      {children}
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={() => dismiss(cycleId)} className="text-sm font-medium text-muted hover:text-ink hover:underline">
          Dismiss
        </button>
      </div>
    </section>
  );
}
