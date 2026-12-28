"use client";

import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

const EASE_IN = [0.2, 0, 0, 1] as const;
const EASE_OUT = [0.4, 0, 1, 1] as const;

// Bottom sheet on phones, centred panel on larger screens. Only opacity and transform
// move. Without onClose it cannot be dismissed.
export function Sheet({ open, onClose, label, children, media }: {
  open: boolean;
  onClose?: () => void;
  label: string;
  children: React.ReactNode;
  // Full-bleed picture above the content; it is also a drag handle.
  media?: React.ReactNode;
}) {
  const drag = useDragControls();
  const panel = useRef<HTMLDivElement | null>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current?.();
      if (event.key !== "Tab" || !panel.current) return;
      // Keep keyboard focus inside while the page behind is covered.
      const stops = [...panel.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),textarea,select")];
      const [first, last] = [stops[0], stops[stops.length - 1]];
      if (!first) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-end bg-ink/55 sm:place-items-center sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.18 } }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: { duration: 0.24, ease: EASE_IN } }}
            exit={{ y: "100%", transition: { duration: 0.2, ease: EASE_OUT } }}
            drag={onClose ? "y" : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 650) onClose?.(); }}
            className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[20px] bg-surface pb-[env(safe-area-inset-bottom)] text-ink outline-none sm:rounded-[20px]"
          >
            {onClose ? (
              <>
                <div className={`touch-none ${media ? "relative" : "h-6 sm:h-3"}`} onPointerDown={(event) => drag.start(event)}>
                  <span aria-hidden="true" className={`absolute left-1/2 top-2.5 z-10 h-1 w-10 -translate-x-1/2 rounded-full sm:hidden ${media ? "bg-white" : "bg-ink/20"}`} />
                  {media}
                </div>
                <button type="button" aria-label="Close" onClick={onClose} className="press absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white text-ink shadow-card"><X size={18} /></button>
              </>
            ) : null}
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
