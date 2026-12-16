"use client";

/**
 * State and behaviour for the shell's contextual "+" action: running it, and
 * opening, placing and closing its popover menu.
 *
 * AppShell returns early for bare routes and while auth resolves, so this must
 * be called ABOVE those returns. Declaring these hooks below them changed the
 * hook count between renders and crashed the app on sign-in (React #310).
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { AddAction, AddRunner } from "./AddAction";

/** Width of the popover when it is anchored under a button. */
const MENU_WIDTH = 232;
/** Smallest gap kept between the popover and either viewport edge. */
const VIEWPORT_MARGIN = 12;
/** Vertical gap between the trigger and the popover. */
const TRIGGER_GAP = 8;

/** Right-align the menu under its trigger, clamped to the viewport. */
function anchoredStyle(anchor: DOMRect): CSSProperties {
  const maxLeft = window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN;
  return {
    left: Math.round(Math.min(Math.max(VIEWPORT_MARGIN, anchor.right - MENU_WIDTH), maxLeft)),
    top: Math.round(anchor.bottom + TRIGGER_GAP),
    bottom: "auto",
    transform: "none",
    minWidth: MENU_WIDTH,
  };
}

export function useAddMenu(action: AddAction) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);

  const close = useCallback(() => setOpen(false), []);

  const run: AddRunner = (trigger) => {
    if (action.type === "link") { router.push(action.href); return; }
    if (action.type === "button") { action.onClick(); return; }
    // Only the desktop header button passes a trigger. The bottom bar's "+"
    // sits at the foot of the screen, where "below the trigger" is off-screen,
    // so it keeps the CSS placement that floats the menu above the bar.
    setAnchor(trigger ? trigger.getBoundingClientRect() : null);
    setOpen((v) => !v);
  };

  // Pages call this through context, which needs a stable identity or every
  // consumer re-renders with the shell. The ref holds the latest closure.
  const runRef = useRef(run);
  runRef.current = run;
  const runStable = useCallback<AddRunner>((trigger) => runRef.current(trigger), []);

  // A fixed menu pinned to a rect would drift from its button as the page
  // moves, so it closes instead of chasing it.
  useEffect(() => {
    if (!isOpen || !anchor) return;
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [isOpen, anchor, close]);

  return {
    isOpen,
    close,
    run,
    runStable,
    menuStyle: anchor ? anchoredStyle(anchor) : undefined,
  };
}
