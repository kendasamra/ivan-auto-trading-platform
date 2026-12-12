"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BellRing, X } from "lucide-react";

export type Toast = { id: number; title: string; body: string | null; link: string | null };

const LIFETIME_MS = 8000;

function ToastCard({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(LIFETIME_MS);
  const started = useRef(0);

  useEffect(() => {
    if (paused) return;
    started.current = Date.now();
    const t = window.setTimeout(onClose, remaining.current);
    return () => {
      window.clearTimeout(t);
      remaining.current -= Date.now() - started.current;
    };
  }, [paused, onClose]);

  return (
    <div
      role="status"
      className="pointer-events-auto relative flex w-80 max-w-full gap-3 overflow-hidden rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-bottom-2 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-warn"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-warn/15">
        <BellRing className="size-4 text-warn" />
      </span>
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="text-sm font-medium">{toast.title}</p>
        {toast.body && <p className="text-sm text-muted-foreground">{toast.body}</p>}
        {toast.link && (
          <Link href={toast.link} onClick={onClose} className="w-fit text-sm font-medium text-primary hover:underline">
            Open
          </Link>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label="Dismiss notification" className="self-start rounded p-0.5 text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}

const subscribeNoop = () => () => {};

/**
 * Pop-up cards for notifications that arrive while the user is on the page. Newest at the bottom.
 * Rendered into <body> through a portal: a parent with backdrop-filter or transform (like the blurred
 * top bar) would otherwise become the containing block for position: fixed and clip the cards.
 */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!mounted) return null;
  return createPortal(
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[100] flex max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onClose={() => onDismiss(t.id)} />
      ))}
    </div>,
    document.body,
  );
}
