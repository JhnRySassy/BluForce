export const approvedSeenKey = (id: string) => `bf.pro.approved.seen.${id}`;
/** Set when a pro taps "Not now" on P0, so they land on Pro home (locked until verified) instead of P0 again. */
export const welcomeSkippedKey = (id: string) => `bf.pro.welcome.skipped.${id}`;
/** In-memory: a customer just tapped "Start verification" on the Become-a-pro screen, so the Pro stack skips P0 and opens the checklist. */
export const proFlags = { startVerification: false };
