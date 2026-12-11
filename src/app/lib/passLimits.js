/* =========================================================
   Why can't I message / connect / share? Two different causes,
   and the app must say which (the owner, Dec 10 2026: "fix it"):
   • "own": MY pass doesn't include it. "View attendees only"
     passes (and, soon, an account with no pass: a "sneak peek ...
     just to be enticed enough") can see who's attending but can't
     start a message, send a request or share contact details. The
     server decides and sends it in GET /social/me: `rights`
     (sendMessages / sendRequests / shareContact false),
     `passAccess` ("view" | "full" | null) and `passReach`
     ("event" | "all"; missing on an older server = "all").
   • "other": THEY switched it off, or aren't reachable in the app.
   Before, the app blamed the other person for both ("In person
   only", "{name} isn't taking messages in the app").
   Pure (no browser, no stores) so it runs under node --test.
========================================================= */

/** "view" | "full" | null (not sent, or the server has no pass on file). */
export function passAccessOf(me) {
  const v = me?.passAccess;
  return v === "view" || v === "full" ? v : null;
}

/** "event": this pass only messages people at its own event. Anything else (or missing) = "all". */
export function passReachOf(me) {
  return me?.passReach === "event" ? "event" : "all";
}

/** true / false, or null when /auth/me hasn't answered (we never tell someone they have no pass on a guess). */
export function hasPass(user) {
  if (!user || !Array.isArray(user.tickets)) return null;
  return user.tickets.length > 0;
}

/**
 * What MY pass holds back. A right is only "mine to blame" when the server said false for it
 * (missing = allowed, as lib/auth.js can()). Guests are never limited here: they keep "Get a pass to …".
 * → { messages, requests, share, any, noPass, access, reach }
 */
export function ownLimits({ signedIn = false, me = null, user = null } = {}) {
  const off = (right) => !!signedIn && me?.rights?.[right] === false;
  const messages = off("sendMessages"), requests = off("sendRequests"), share = off("shareContact");
  const any = messages || requests || share;
  return { messages, requests, share, any, noPass: any && hasPass(user) === false, access: passAccessOf(me), reach: passReachOf(me) };
}

/**
 * Per action: "ok" (I can), "own" (my pass), "other" (their switches, or they're not reachable).
 * `canMsg` / `canReq`: what lib/social.js canMessage / canRequest answered for this person.
 */
export function contactCause({ own, canMsg, canReq }) {
  return {
    message: canMsg ? "ok" : own?.messages ? "own" : "other",
    request: canReq ? "ok" : own?.requests ? "own" : "other",
  };
}

export const NO_PASS_TEXT = "Get a pass to message and meet people.";
export const VIEW_PASS_LEAD = "Your pass lets you see who's attending.";

/**
 * The words for an "own" limit, and the button that goes to the passes.
 * `cause`: from contactCause (leave out for "whatever my pass holds back").
 * → { title, text, cta } or null when my pass isn't what's in the way.
 */
export function ownPassCopy(own, cause) {
  const msg = cause ? cause.message === "own" : !!own?.messages;
  const req = cause ? cause.request === "own" : !!own?.requests;
  if (!own || (!msg && !req)) return null;
  if (own.noPass) return { title: "Get a pass to message and meet people", text: NO_PASS_TEXT, cta: "Get a pass" };
  const what = msg && req ? "Messaging and connecting come" : msg ? "Messaging comes" : "Connecting comes";
  return { title: "Your pass is view only", text: `${VIEW_PASS_LEAD} ${what} with passes that have full app access.`, cta: "See passes" };
}

/** The other person's side, worded as before. `canMsg` / `canReq` false only where THEY are the cause. Null when neither. */
export function otherLimitText(given, { canMsg, canReq }) {
  return !canMsg && !canReq ? `${given} isn't taking messages or connection requests in the app. Catch them in person at the festival.`
    : !canMsg ? `${given} isn't taking messages in the app. Send a connection request instead.`
      : !canReq ? `${given} isn't taking connection requests in the app.` : null;
}

/**
 * The sentence to show from a refused call's JSON body. The server's words win: `error` when it's a
 * sentence; `message` when `error` is only a code ("view_only", "cross_event" …). "" when it sent neither.
 */
export function refusalMessage(data) {
  const error = typeof data?.error === "string" ? data.error.trim() : "";
  const message = typeof data?.message === "string" ? data.message.trim() : "";
  const isCode = (s) => /^[A-Za-z0-9_.:-]+$/.test(s);
  if (error && !isCode(error)) return error;
  return message && !isCode(message) ? message : error || message;
}

/** A send the server refused because of my pass (403) → offer the passes with its message. */
export function refusedByPass(status, own) {
  return status === 403 && !!own && (own.any || own.access === "view" || own.reach === "event");
}
