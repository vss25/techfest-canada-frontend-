import { createStore } from "./store";
import { API } from "./config";
import { ApiError, get, isDemoApi, post, put } from "./api";
import { getToken } from "./auth";
import { loadFailure } from "./meetingsPlan.js";

/* =========================================================
   Meetings and matchmaking (Dec 10 2026). The owner: "match making
   and meeting setup is the number one USP for us. People want to
   meet others." Backend: /api/social/meetings (routes/meetings.js).
     GET  social/meetings                       → { title, requestButton, emptyText, events: [access], incoming, outgoing, upcoming, past }
     GET  social/meetings/access?with=          → may I ask this person, at which event, and the sentence when not
     GET  social/meetings/slots?eventKey=&with= → the times, by day (available, preferred)
     GET  social/meetings/recommendations       → people to meet, a reason each
     POST social/meetings { toUserId, eventKey, slots, note }
     POST social/meetings/:id/accept|decline|propose|reschedule|cancel|place
   A server from before this answers 404: status "missing", and the app keeps what it did before
   ("Book time" opens a chat, recommendations worked out on the phone). The demo account is the same.
========================================================= */

export const meetings = createStore({ status: "idle", data: null, error: "" });
let version = 0;

/** Loads (or refreshes) my meetings. Never throws; what's on screen stays while it refreshes. */
export async function loadMeetings() {
  const v = ++version;
  if (meetings.get().status === "idle") meetings.set({ status: "loading" });
  try {
    const data = await get("social/meetings", { cache: "no-store" });
    if (v === version) meetings.set({ status: "ready", data, error: "" });
  } catch (err) {
    if (v !== version) return;
    const kind = loadFailure(err);
    // A refresh that fails keeps the lists; only the first load shows the error.
    meetings.set((s) => (kind === "missing" ? { status: "missing", data: null, error: "" } : s.data ? s : { status: "error", data: null, error: err.message || "Couldn't load your meetings." }));
  }
}

const q = encodeURIComponent;
export const fetchAccess = (withId, eventKey = "") => get(`social/meetings/access?with=${q(withId)}${eventKey ? `&eventKey=${q(eventKey)}` : ""}`, { cache: "no-store" });
export const fetchSlots = ({ eventKey, withId = "", meetingId = "" }) =>
  get(`social/meetings/slots?eventKey=${q(eventKey)}${withId ? `&with=${q(withId)}` : ""}${meetingId ? `&meetingId=${q(meetingId)}` : ""}`, { cache: "no-store" });
export const fetchRecommendations = (eventKey = "", limit = 20) => get(`social/meetings/recommendations?limit=${limit}${eventKey ? `&eventKey=${q(eventKey)}` : ""}`, { cache: "no-store" });
export const fetchEventAvailability = (eventKey) => get(`social/meetings/availability?eventKey=${q(eventKey)}`, { cache: "no-store" });
export const saveEventAvailability = (eventKey, body) => put(`social/meetings/availability?eventKey=${q(eventKey)}`, body);

/** Each of these answers the meeting as it is now, and refreshes the lists behind it. */
const then = async (p) => { const m = await p; loadMeetings(); return m; };
export const requestMeeting = ({ toUserId, eventKey, slots, note }) => then(post("social/meetings", { toUserId, eventKey, slots, note }));
export const meetingAction = (id, action, body = {}) => then(post(`social/meetings/${q(id)}/${action}`, body));

/** The calendar file of a confirmed meeting (needs the sign-in, so it's fetched and then saved). */
export async function downloadIcs(meeting) {
  if (isDemoApi()) throw new ApiError("This part isn't in the demo.", 404);
  const res = await fetch(`${API}/social/meetings/${q(meeting.id)}/ics`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError("Couldn't get the calendar file. Try again.", res.status);
  const url = URL.createObjectURL(new Blob([await res.text()], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url; a.download = "meeting.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

window.addEventListener("ttfc:signed-out", () => { version++; meetings.set({ status: "idle", data: null, error: "" }); });
