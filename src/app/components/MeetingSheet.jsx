import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, Check, Ticket, TriangleAlert } from "lucide-react";
import { useStore } from "../lib/store";
import { cms, sessionById } from "../lib/cms";
import { bookmarks, social } from "../lib/social";
import { fetchAccess, fetchSlots, meetingAction, requestMeeting } from "../lib/meetings";
import { clashWith, lockView, requestOptions, toggleSlot } from "../lib/meetingsPlan.js";
import { givenName, showAlert } from "../lib/ui";
import { Button, Sheet, Spinner } from "./ui";

/* =========================================================
   Request a meeting / propose other times / ask to move a confirmed
   one (Dec 10 2026). Everything shown comes from the server: whether
   I may ask this person and the sentence when I can't (with the way
   to the passes), the event, the days and times, which are taken,
   which fall in the hours the other person said they're free, and
   how many times I may propose. The one thing worked out here: a
   warning when a picked time overlaps a session I saved.
     mode "request"     person { id, name }, optional eventKey
     mode "propose"     meeting (I was asked: suggest other times)
     mode "reschedule"  meeting (confirmed: ask to move it)
========================================================= */

/** The server's "you can't, and why": its sentence and its button. */
export function MeetingLock({ lock, onOpenMeeting }) {
  const v = lockView(lock);
  if (!v) return null;
  return (
    <div className="info-note meet-lock" role="note">
      <Ticket aria-hidden="true" />
      <span style={{ flex: 1, minWidth: 0 }}>
        {v.message}
        {v.cta && <a className="meet-lock-cta" href={v.cta.url}>{v.cta.label}</a>}
        {onOpenMeeting && <button type="button" className="meet-lock-cta" onClick={onOpenMeeting}>Open the meeting</button>}
      </span>
    </div>
  );
}

const TITLES = { request: "Request a meeting", propose: "Propose other times", reschedule: "Ask to change the time" };

export default function MeetingSheet({ mode = "request", person, meeting, eventKey: wantedEvent = "", onClose, onDone }) {
  const navigate = useNavigate();
  const c = useStore(cms);
  const s = useStore(social);
  const other = meeting?.with || person;
  const given = givenName(other?.name || "");
  const [access, setAccess] = useState(null);      // request only: may I, and at which events
  const [eventKey, setEventKey] = useState(meeting?.eventKey || wantedEvent);
  const [slots, setSlots] = useState(null);
  const [day, setDay] = useState("");
  const [picked, setPicked] = useState([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // 1. May I ask them, and where (a request only; a meeting already has its event).
  useEffect(() => {
    if (mode !== "request") return undefined;
    let alive = true;
    fetchAccess(other.id, wantedEvent).then((a) => {
      if (!alive) return;
      setAccess(a);
      if (a.canRequest) setEventKey(a.eventKey);
    }).catch((e) => { if (alive) setError(e.message || "Couldn't check. Try again."); });
    return () => { alive = false; };
  }, [mode, other.id, wantedEvent]);

  // 2. The times for that event with that person.
  const ready = mode !== "request" || !!access?.canRequest;
  useEffect(() => {
    if (!ready || !eventKey) return undefined;
    let alive = true;
    setSlots(null); setPicked([]);
    fetchSlots({ eventKey, withId: other.id, meetingId: meeting?.id || "" }).then((r) => {
      if (!alive) return;
      setSlots(r);
      setDay((r.days.find((d) => d.slots.some((x) => x.available)) || r.days[0])?.date || "");
    }).catch((e) => { if (alive) setError(e.message || "Couldn't load the times. Try again."); });
    return () => { alive = false; };
  }, [ready, eventKey, other.id, meeting?.id]);

  // Sessions I saved, for the clash warning (only when the app has them for these days).
  const saved = useMemo(() => bookmarks(s).map((id) => sessionById(id, c)).filter(Boolean), [s, c]);
  const all = useMemo(() => (slots?.days || []).flatMap((d) => d.slots), [slots]);
  const clashes = picked.map((id) => ({ slot: all.find((x) => x.id === id), session: clashWith(all.find((x) => x.id === id), saved) })).filter((x) => x.session);
  const max = slots?.maxSlots || 3;
  const options = requestOptions(access);
  const current = slots?.days.find((d) => d.date === day);
  const anyPreferred = all.some((x) => x.preferred && x.available);

  const send = async () => {
    setBusy(true); setError("");
    try {
      const body = { slots: picked, note: note.trim() };
      const m = mode === "request" ? await requestMeeting({ toUserId: other.id, eventKey, ...body }) : await meetingAction(meeting.id, mode, body);
      showAlert(mode === "request" ? "Request sent" : "Sent", m.statusLine || "");
      onDone?.(m);
      onClose();
    } catch (e) {
      // "That time was just taken": the times are loaded again so the taken one greys out.
      setError(e.message || "Couldn't send. Try again.");
      if (e.status === 409 && eventKey) fetchSlots({ eventKey, withId: other.id, meetingId: meeting?.id || "" }).then((r) => { setSlots(r); setPicked((p) => p.filter((id) => r.days.some((d) => d.slots.some((x) => x.id === id && x.available)))); }).catch(() => {});
    } finally { setBusy(false); }
  };

  const locked = mode === "request" && access && !access.canRequest;
  return (
    <Sheet open onClose={busy ? undefined : onClose} title={TITLES[mode]} medium>
      <div className="sheet-body stack" style={{ paddingBottom: 16 }}>
        <p className="muted small" style={{ margin: 0 }}>
          {mode === "request" ? `Pick up to ${max} times that suit you. ${given || "They"} chooses one, or suggests another.`
            : mode === "propose" ? `Pick up to ${max} other times for ${given || "them"} to choose from.`
              : `Pick up to ${max} new times. Your meeting keeps its time until ${given || "they"} accept${given ? "s" : ""}.`}
        </p>
        {error && <div className="info-note" role="alert"><TriangleAlert aria-hidden="true" /><span>{error}</span></div>}
        {mode === "request" && !access && !error && <Spinner label="Checking" />}
        {locked && <MeetingLock lock={access.lock} onOpenMeeting={access.existingMeetingId ? () => { onClose(); navigate("/meetings"); } : null} />}
        {!locked && options.length > 1 && (
          <div className="chips chips--wrap" role="group" aria-label="Event">
            {options.map((o) => <button key={o.eventKey} type="button" className={"chip pressable" + (o.eventKey === eventKey ? " chip--on" : "")} aria-pressed={o.eventKey === eventKey} onClick={() => setEventKey(o.eventKey)}>{o.name}</button>)}
          </div>
        )}
        {mode === "request" && access?.canRequest && access.remainingText && <span className="tiny muted">{access.name}{access.dates ? ` · ${access.dates}` : ""} · {access.remainingText}</span>}
        {ready && !slots && !error && <Spinner label="Loading the times" />}
        {ready && slots && slots.days.length === 0 && <div className="info-note"><CalendarClock aria-hidden="true" /><span>{slots.emptyText || "There are no times left to pick."}</span></div>}
        {ready && slots && slots.days.length > 0 && (
          <>
            {slots.days.length > 1 && (
              <div className="chips" role="group" aria-label="Day">
                {slots.days.map((d) => <button key={d.date} type="button" className={"chip pressable" + (d.date === day ? " chip--on" : "")} aria-pressed={d.date === day} onClick={() => setDay(d.date)}>{d.label}</button>)}
              </div>
            )}
            <div className="meet-slots" role="group" aria-label={`Times on ${current?.label || ""}${slots.zone ? ` (${slots.zone})` : ""}`}>
              {(current?.slots || []).map((x) => {
                const on = picked.includes(x.id);
                const full = !on && picked.length >= max;
                return (
                  <button key={x.id} type="button" className={"meet-slot pressable" + (on ? " is-on" : "") + (x.preferred && x.available ? " is-pref" : "")} aria-pressed={on}
                    disabled={!x.available || full} onClick={() => setPicked((p) => toggleSlot(p, x.id, max))}
                    aria-label={`${x.label}${!x.available ? (x.reason === "you_busy" ? ", you have a meeting then" : ", not available") : x.preferred ? `, ${given || "they"} said they're free` : ""}`}>
                    {x.label}
                  </button>
                );
              })}
            </div>
            <span className="tiny muted">
              {slots.zone ? `Times in ${slots.zone}. ` : ""}Greyed out: one of you already has a meeting then.{anyPreferred ? ` Outlined: ${given || "they"} said they're free.` : ""}
            </span>
            {clashes.map((x) => (
              <div key={x.slot.id} className="info-note" role="note"><TriangleAlert aria-hidden="true" /><span>{x.slot.label} overlaps a session you saved: {x.session.title}. You can still pick it.</span></div>
            ))}
            <label className="stack-sm">
              <span className="eyebrow eyebrow--muted">Add a note (optional)</span>
              <textarea className="textarea meet-note" value={note} maxLength={slots.noteMax || 280} onChange={(e) => setNote(e.target.value)} placeholder="What you'd like to talk about" />
            </label>
            <Button variant="primary" size="lg" block loading={busy} disabled={!picked.length} onClick={send}>
              {mode === "request" ? (access?.requestButton || "Request a meeting") : "Send"}<Check aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
