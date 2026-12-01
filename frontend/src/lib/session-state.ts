/**
 * "Is someone signed in (with a confirmed email)?" for code outside React components.
 * Kept up to date by AuthContext. It is only a hint for the page (e.g. skip a request for a
 * guest); the server checks the session cookie on every protected request.
 */
let signedInVerified = false;

export const SIGNED_IN_EVENT = 'stampdraw:signed-in';

export const setSignedInVerified = (v: boolean) => {
  const changed = v !== signedInVerified;
  signedInVerified = v;
  // code that waits for the account (e.g. favourites) can react once it is known
  if (changed && v && typeof window !== 'undefined') window.dispatchEvent(new Event(SIGNED_IN_EVENT));
};

export const isSignedIn = () => signedInVerified;
