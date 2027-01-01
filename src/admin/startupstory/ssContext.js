/* =========================================================
   Who is using StartupStory: GET /console/ss/me, asked once per
   sign-in and shared by every screen (a small store, so moving
   between screens doesn't ask again). Forgotten on sign-out.
     useSS() → { status, role, can(right), name, email, staff,
                 offline, error, reload }
   TTFC staff count as StartupStory admins (the contract); while
   the StartupStory server can't be reached they still see the
   screens as admins (`offline`), each screen showing its own
   loading or error state. A StartupStory brand account needs the
   server's answer: without it there is no role and no screen.
========================================================= */
import { useEffect, useSyncExternalStore } from "react";
import { useAdmin } from "../adminContext";
import { ssApi } from "./ssApi";
import { can as canDo, roleFrom } from "./ssRights";

const IDLE = { status: "idle", data: null, error: null };
let state = IDLE;
let inflight = null;
const subs = new Set();
const emit = (next) => { state = next; subs.forEach((f) => f()); };

export function loadSSMe(force = false) {
  if (inflight) return inflight;
  if (!force && state.status === "ready") return Promise.resolve(state.data);
  emit({ ...state, status: "loading", error: null });
  inflight = ssApi.me().then(
    (data) => { emit({ status: "ready", data: data || {}, error: null }); return data; },
    (error) => { emit({ status: "error", data: null, error }); return null; },
  ).finally(() => { inflight = null; });
  return inflight;
}

if (typeof window !== "undefined") window.addEventListener("authChanged", () => { inflight = null; emit(IDLE); });

const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const snapshot = () => state;

export function useSS() {
  const { me } = useAdmin();
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { if (state.status === "idle") loadSSMe(); }, []);
  const staff = String(me?.role || "") === "admin";
  const serverRole = roleFrom(s.data);
  const offline = staff && s.status === "error";
  const role = serverRole || (offline ? "admin" : "");
  return {
    status: s.status, error: s.error, role, staff, offline,
    name: s.data?.name || me?.name || "", email: s.data?.email || me?.email || "",
    can: (right) => canDo(role, right),
    reload: () => loadSSMe(true),
  };
}
