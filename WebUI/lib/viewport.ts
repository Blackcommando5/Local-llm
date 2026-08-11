/** Matches Tailwind's `md` breakpoint, so JS and CSS agree on "mobile". */
export const MOBILE_QUERY = '(max-width: 767.98px)';

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}
