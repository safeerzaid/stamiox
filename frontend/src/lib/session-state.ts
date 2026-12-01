/**
 * "Is someone signed in (with a confirmed email)?" for code outside React components.
 * Kept up to date by AuthContext. It is only a hint for the page (e.g. skip a request for a
 * guest); the server checks the session cookie on every protected request.
 */
let signedInVerified = false;

export const setSignedInVerified = (v: boolean) => {
  signedInVerified = v;
};

export const isSignedIn = () => signedInVerified;
