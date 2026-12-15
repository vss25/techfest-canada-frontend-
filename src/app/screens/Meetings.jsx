import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CalendarPlus, Check, MapPin, Sparkles, Ticket, X } from "lucide-react";
import { useStore } from "../lib/store";
import { auth, isSignedIn } from "../lib/auth";
import { fileURL } from "../lib/config";
import { downloadIcs, fetchRecommendations, loadMeetings, meetingAction, meetings } from "../lib/meetings";
import { acceptChoices, isLive, lockView, whenLine } from "../lib/meetingsPlan.js";
import { confirmDialog, givenName, showAlert, usePolling } from "../lib/ui";
import { Avatar, Button, Empty, Sheet, Spinner, TopBar } from "../components/ui";
import MeetingSheet, { MeetingLock } from "../components/MeetingSheet";

/* =========================================================
   Meetings (Dec 10 2026). The owner: "match making and meeting setup
   is the number one USP for us. People want to meet others."
   One screen: what my pass allows at each event (the server's words:
   how many requests are left, or why not and the way to the passes),
   requests waiting for my answer, the ones I sent, upcoming meetings,
   people the server recommends (a reason each, "Request a meeting"),
   and past ones. Each meeting shows the buttons the server lists in
   `actions`: accept (a time), decline, propose other times, cancel,
   ask to change the time, say where to meet, add to calendar.
   A server from before meetings: "Meetings aren't open yet" and the
   way to Free to meet, which works as before.
========================================================= */

function PlaceSheet({ meeting, onClose }) {
  const [place, setPlace] = useState(meeting.place?.custom || "");
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await meetingAction(meeting.id, "place", { place: place.trim() }); onClose(); }
    catch (err) { showAlert("Couldn't save", err.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title="Where will you meet?">
      <form className="sheet-body stack" onSubmit={save}>
        <input className="input" value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} placeholder='e.g. "By the registration desk"' aria-label="Place" autoFocus enterKeyHint="done" />
        <Button type="submit" variant="primary" block loading={busy} disabled={!place.trim()}>Save</Button>
      </form>
    </Sheet>
  );
}

function MeetingCard({ m, onSheet }) {
  const [busy, setBusy] = useState("");
  const p = m.with || {};
  const given = givenName(p.name || "");
  const work = [p.jobTitle, p.organization].filter(Boolean).join(" · ");
  const can = (a) => m.actions.includes(a);
  const choices = acceptChoices(m);
  const run = async (key, fn) => {
    setBusy(key);
    try { await fn(); } catch (err) { showAlert("That didn't work", err.message); loadMeetings(); } finally { setBusy(""); }
  };
  const decline = async () => {
    const change = m.status === "confirmed";
    const ok = await confirmDialog(change
      ? { title: "Keep the current time?", message: `${given || "They"} will be told you can't make the new time. Your meeting stays as it is.`, confirm: "Keep the current time" }
      : { title: "Decline this meeting?", message: `${given || "They"} will be told.`, confirm: "Decline", destructive: true });
    if (ok) run("decline", () => meetingAction(m.id, "decline"));
  };
  const cancel = async () => {
    const ok = await confirmDialog(m.status === "confirmed"
      ? { title: "Cancel this meeting?", message: `${given || "They"} will be told, and the time is freed for both of you.`, confirm: "Cancel the meeting", destructive: true }
      : { title: "Withdraw your request?", message: "You can send a new one later.", confirm: "Withdraw", destructive: true });
    if (ok) run("cancel", () => meetingAction(m.id, "cancel"));
  };
  return (
    <li className="card meet-card">
      <Link to={`/people/${encodeURIComponent(p.id)}`} state={{ peek: { name: p.name, avatarUrl: p.avatarUrl }, eventKey: m.eventKey }} className="row meet-who pressable" aria-label={`${p.name}${work ? `, ${work}` : ""}. Opens their profile`}>
        <Avatar name={p.name} src={fileURL(p.avatarUrl)} size={44} round />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b className="clamp-2">{p.name}</b>
          {work && <span className="tiny muted clamp-2">{work}</span>}
        </span>
        {m.prematchedLabel && <span className="tier-badge">{m.prematchedLabel}</span>}
      </Link>
      <div className="meet-lines">
        <span className="meet-status">{m.statusLine}</span>
        {whenLine(m) && <span className="meet-line"><CalendarClock aria-hidden="true" /><span>{whenLine(m)}{m.zone ? ` (${m.zone})` : ""}</span></span>}
        {m.change && <span className="meet-line"><CalendarClock aria-hidden="true" /><span>{m.change.byMe ? "You asked for" : `${given || "They"} asked for`}: {m.change.slots.map((x) => x.label).join(" or ")}{m.change.note ? ` · “${m.change.note}”` : ""}</span></span>}
        {m.place?.text && <span className="meet-line"><MapPin aria-hidden="true" /><span>{m.place.text}</span></span>}
        {m.reason && <span className="meet-line"><Sparkles aria-hidden="true" /><span>{m.reason}</span></span>}
        {m.note && <span className="meet-note-text">“{m.note}”</span>}
        <span className="tiny muted">{m.eventName}</span>
      </div>
      {m.actions.length > 0 && (
        <div className="meet-actions">
          {choices.map((x) => (
            <Button key={x.id} variant="primary" size="sm" icon={Check} loading={busy === x.id} disabled={!!busy} onClick={() => run(x.id, () => meetingAction(m.id, "accept", { slot: x.id }))}>
              {choices.length > 1 || m.status === "confirmed" ? `Accept ${x.label}` : "Accept"}
            </Button>
          ))}
          {can("propose") && <Button size="sm" disabled={!!busy} onClick={() => onSheet({ mode: "propose", meeting: m })}>Propose other times</Button>}
          {can("decline") && <Button size="sm" icon={X} loading={busy === "decline"} disabled={!!busy} onClick={decline}>{m.status === "confirmed" ? "Keep current time" : "Decline"}</Button>}
          {can("setPlace") && <Button size="sm" icon={MapPin} disabled={!!busy} onClick={() => onSheet({ mode: "place", meeting: m })}>{m.place?.custom ? "Change where" : "Say where"}</Button>}
          {m.icsPath && <Button size="sm" icon={CalendarPlus} loading={busy === "ics"} disabled={!!busy} onClick={() => run("ics", () => downloadIcs(m))}>Add to calendar</Button>}
          {can("reschedule") && <Button size="sm" disabled={!!busy} onClick={() => onSheet({ mode: "reschedule", meeting: m })}>Change the time</Button>}
          {can("cancel") && <Button size="sm" variant="danger" loading={busy === "cancel"} disabled={!!busy} onClick={cancel}>{m.status === "confirmed" ? "Cancel" : "Withdraw"}</Button>}
        </div>
      )}
    </li>
  );
}

function Section({ id, title, items, onSheet }) {
  if (!items?.length) return null;
  return (
    <section className="stack-sm" aria-labelledby={id}>
      <h2 id={id} className="eyebrow">{title} <span className="muted">· {items.length}</span></h2>
      <ul className="meet-list">{items.map((m) => <MeetingCard key={m.id} m={m} onSheet={onSheet} />)}</ul>
    </section>
  );
}

/** What my pass allows at an event, in the server's words. */
function EventAccess({ ev }) {
  const lock = lockView(ev.lock);
  return (
    <div className="card card--tight stack-sm">
      <div className="row" style={{ alignItems: "baseline" }}>
        <b style={{ flex: 1, minWidth: 0 }}>{ev.name}</b>
        {ev.dates && <span className="tiny muted">{ev.dates}</span>}
      </div>
      {ev.remainingText && <span className="small">{ev.remainingText}</span>}
      {ev.prematched?.text && <span className="small"><Sparkles aria-hidden="true" style={{ width: 13, height: 13, verticalAlign: -2, marginRight: 4 }} />{ev.prematched.text}{ev.prematched.proposed + ev.prematched.confirmed > 0 ? ` (${ev.prematched.confirmed} confirmed, ${ev.prematched.proposed} waiting)` : ""}</span>}
      {lock && <MeetingLock lock={ev.lock} />}
    </div>
  );
}

/** People the server recommends for an event, a reason each. */
function Recommended({ eventKey, onSheet, refreshKey }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let alive = true;
    fetchRecommendations(eventKey, 12).then((x) => { if (alive) setR(x); }).catch(() => { if (alive) setR({ people: [], emptyText: "" }); });
    return () => { alive = false; };
  }, [eventKey, refreshKey]);
  if (!r) return <Spinner label="Finding people to meet" />;
  if (!r.people.length) return r.emptyText ? <div className="empty-note"><Sparkles aria-hidden="true" />{r.emptyText}</div> : null;
  return (
    <section className="stack-sm" aria-labelledby="meet-rec">
      <h2 id="meet-rec" className="eyebrow">People to meet{r.eventName ? ` at ${r.eventName}` : ""}</h2>
      <ul className="meet-list">
        {r.people.map(({ person: p, reason, canRequest }) => {
          const work = [p.jobTitle, p.organization].filter(Boolean).join(" · ");
          return (
            <li key={p.id} className="card meet-card">
              <Link to={`/people/${encodeURIComponent(p.id)}`} state={{ peek: { name: p.name, avatarUrl: p.avatarUrl }, eventKey: r.eventKey }} className="row meet-who pressable" aria-label={`${p.name}${work ? `, ${work}` : ""}. Opens their profile`}>
                <Avatar name={p.name} src={fileURL(p.avatarUrl)} size={44} round />
                <span style={{ flex: 1, minWidth: 0 }}><b className="clamp-2">{p.name}</b>{work && <span className="tiny muted clamp-2">{work}</span>}</span>
              </Link>
              {reason && <span className="meet-line"><Sparkles aria-hidden="true" /><span>{reason}</span></span>}
              {canRequest
                ? <Button variant="primary" size="sm" icon={CalendarClock} onClick={() => onSheet({ mode: "request", person: p, eventKey: r.eventKey })}>{r.requestButton || "Request a meeting"}</Button>
                : lockView(r.lock)?.cta && <a className="btn btn-sm pressable" href={lockView(r.lock).cta.url}><Ticket aria-hidden="true" />{lockView(r.lock).cta.label}</a>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function Meetings() {
  const a = useStore(auth);
  const st = useStore(meetings);
  const signedIn = isSignedIn(a);
  const [sheet, setSheet] = useState(null);
  const [sent, setSent] = useState(0);
  usePolling(() => { if (signedIn) loadMeetings(); }, 60000, [signedIn]);
  const d = st.data;
  const live = isLive(st);
  const none = d && !d.incoming.length && !d.outgoing.length && !d.upcoming.length && !d.past.length;
  return (
    <div className="page">
      <TopBar title={d?.title || "Meetings"} />
      <main id="main" className="pad stack-lg" style={{ paddingTop: 12, paddingBottom: 24 }}>
        {!signedIn ? <Empty icon={CalendarClock} title="Meetings">Sign in with your pass to request meetings with people at the event.</Empty>
          : st.status === "idle" || st.status === "loading" ? <Spinner label="Loading your meetings" />
            : st.status === "error" ? <Empty icon={CalendarClock} title="Couldn't load your meetings" action={<Button onClick={loadMeetings}>Try again</Button>}>{st.error}</Empty>
              : !live ? (
                <Empty icon={CalendarClock} title="Meetings aren't open yet" action={<Link className="btn pressable" to="/profile/availability">Set when you're free to meet</Link>}>
                  {d?.emptyText || "When they open for your event, you'll request and confirm meetings here."}
                </Empty>
              ) : (
                <>
                  <div className="stack-sm">{d.events.map((ev) => <EventAccess key={ev.eventKey} ev={ev} />)}</div>
                  <Section id="meet-in" title="Waiting for your answer" items={d.incoming} onSheet={setSheet} />
                  <Section id="meet-up" title="Upcoming" items={d.upcoming} onSheet={setSheet} />
                  <Section id="meet-out" title="Sent" items={d.outgoing} onSheet={setSheet} />
                  {none && <div className="empty-note"><CalendarClock aria-hidden="true" />No meetings yet. Pick someone below, or open anyone's profile and tap {d.requestButton || "Request a meeting"}.</div>}
                  {d.events.map((ev) => <Recommended key={ev.eventKey} eventKey={ev.eventKey} onSheet={setSheet} refreshKey={sent} />)}
                  <Section id="meet-past" title="Past" items={d.past} onSheet={setSheet} />
                </>
              )}
      </main>
      {sheet?.mode === "place" && <PlaceSheet meeting={sheet.meeting} onClose={() => setSheet(null)} />}
      {sheet && sheet.mode !== "place" && <MeetingSheet {...sheet} onClose={() => setSheet(null)} onDone={() => setSent((n) => n + 1)} />}
    </div>
  );
}
