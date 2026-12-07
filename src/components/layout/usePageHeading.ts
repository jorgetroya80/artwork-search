import { useEffect, useRef } from 'react';
import { useLocation } from '@tanstack/react-router';

// Set by the router before each navigation: true when the visitor arrived from another page
// (not a first load, not a new search on the same page), so screen reader users hear the new
// page. It stays set until the next navigation: the page leaving may still render with the new
// location, and the page arriving may focus its heading only after it loads.
let isHeadingFocusPending = false;

export function setHeadingFocusPending(isPending: boolean) {
  isHeadingFocusPending = isPending;
}

/**
 * A ref for the page's `<h1>`. After an in-app navigation, the heading gets focus once
 * `isReady` (the page may still be loading its content when it mounts).
 */
export function usePageHeading(isReady = true) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isReady || !isHeadingFocusPending) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [isReady, pathname]);

  return headingRef;
}
