/** Remembers "Join as a pro" from the splash until the role screen after sign-in (in-memory, per app session). */
export const signupIntent = { pro: false, /** email sign-ups choose their password before onboarding, so A5b is skipped */ passwordSet: false };
