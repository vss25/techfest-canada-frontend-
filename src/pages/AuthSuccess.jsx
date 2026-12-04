import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API } from "../utils/api";

/* Where the LinkedIn sign-in comes back to (/auth-success?token=…). Hardened Dec 3 2026 (the owner: "ensure all
   logged in users functionality is pressure tested for edge cases"):
   - The sign-in is only taken when THIS tab started one (AuthModal sets OAUTH_STARTED before leaving for
     LinkedIn). A link someone else made, with their own sign-in or with rubbish in it, is ignored: it used to
     replace whoever was signed in, staff included.
   - It is checked with the account API before it is kept.
   - index.html has already moved it out of the address bar; leaving this page replaces it in the history, so
     Back can never sign a person in again. */
const OAUTH_STARTED = "ttfc.oauthStarted";
const HELD = "ttfc.authSuccessToken";
const FRESH_MS = 15 * 60 * 1000;

function takeToken() {
  let token = "";
  try { token = sessionStorage.getItem(HELD) || ""; sessionStorage.removeItem(HELD); } catch { /* storage blocked */ }
  if (!token) { try { token = new URLSearchParams(window.location.search).get("token") || ""; } catch { token = ""; } }
  return token;
}
function startedHere() {
  try {
    const at = Number(sessionStorage.getItem(OAUTH_STARTED) || 0);
    sessionStorage.removeItem(OAUTH_STARTED);
    return at > 0 && Date.now() - at < FRESH_MS;
  } catch { return false; }
}

export default function AuthSuccess() {
  const navigate = useNavigate();

  useEffect(() => {
    let live = true;
    const home = () => { if (live) navigate("/", { replace: true }); };
    const token = takeToken();
    const mine = startedHere();
    if (!token || !mine) { home(); return undefined; }
    (async () => {
      try {
        const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          localStorage.setItem("token", token);
          window.dispatchEvent(new Event("authChanged"));
          window.dispatchEvent(new CustomEvent("authStateChanged", { detail: { token } }));
        }
      } catch { /* offline, or storage blocked: not signed in */ }
      home();
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <p>Signing you in...</p>;
}
