import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Plus, Search, Send, Sparkles, Trash2, Users } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { useAdmin } from "../adminContext";
import { useAdminEvent } from "../eventContext";
import {
  Badge, Banner, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader, Select, Switch,
  TableWrap, Tabs, Textarea,
} from "../ui";

/* =========================================================
   Website › Events › Meetings (Dec 10 2026). The owner: "match making and meeting setup is the number one USP
   for us. People want to meet others." and "I want to ensure most things are server side so I don't have to
   rely on app update to introduce something."
   Three tabs for the event chosen in the top bar:
   - Pre-matched: who has pre-matched meetings included (set per ticket in Tickets), how many are proposed and
     confirmed; "Suggest matches" proposes pairs and times, staff review and edit them, "Send" creates them.
     Nothing is sent before Send.
   - All meetings: every meeting with its status, filters, a search, and Cancel.
   - Settings: on/off, hours per day, slot length, meeting places (tables), time zone, venue; and (management)
     the numbers, matchmaking weights and wording every event shares.
   Backend: /api/admin/meetings (settings, config, list, prematched, prematched/suggest, prematched/send,
   :id/cancel). A server from before this answers 404: the page then says so and offers nothing to click.
========================================================= */

const keyOf = (e) => e?.eventKey?.current || e?.eventKey || "";
const q = encodeURIComponent;
/** The server isn't updated yet: its 404 for a route it doesn't have (our own 404 says "Event not found"). */
const notDeployed = (err) => err?.status === 404 && !/event not found/i.test(String(err?.message || ""));
const STATUS_TONE = { pending: "warn", confirmed: "good", declined: "neutral", cancelled: "bad", expired: "neutral" };
const STATUS_LABEL = { pending: "Waiting for an answer", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled", expired: "Expired" };
const who = (p) => [p?.jobTitle, p?.organization].filter(Boolean).join(", ");

function NotLive() {
  return (
    <Banner tone="info" icon={CalendarClock} title="Meetings aren't live on the server yet">
      This page works once the server update with meetings is published. Nothing here has been changed.
    </Banner>
  );
}

/* ---------------- Settings ---------------- */

function SettingsTab({ eventKey, eventName, onSaved }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(`/admin/meetings/settings?eventKey=${q(eventKey)}`);
  if (loading) return <LoadingState />;
  if (error) return notDeployed(error) ? <NotLive /> : <ErrorState error={error} onRetry={reload} />;
  return (
    <div className="grid gap-5">
      <SettingsForm key={`${eventKey}:${JSON.stringify(data.settings)}`} data={data} eventName={eventName}
        onSave={async (body) => { await api.put("/admin/meetings/settings", { eventKey, ...body }); toast.success("Saved."); reload(); onSaved?.(); }} />
      <SharedNumbers />
    </div>
  );
}

function SettingsForm({ data, eventName, onSave }) {
  const toast = useToast();
  const s = data.settings;
  const [f, setF] = useState(() => ({
    enabled: s.enabled, slotMinutes: String(s.slotMinutes), dayStart: s.dayStart, dayEnd: s.dayEnd, timezone: s.timezone, venue: s.venue,
    expiryHours: s.expiryHours == null ? "" : String(s.expiryHours), reminderMinutes: s.reminderMinutes == null ? "" : String(s.reminderMinutes),
    // One row per day the server worked out (the event's own dates), with what staff changed for that day.
    days: data.days.map((d) => { const o = s.days.find((x) => x.date === d.date); return { date: d.date, label: d.label, start: o?.start || "", end: o?.end || "", closed: !!o?.closed }; }),
    places: s.places.map((p) => ({ id: p.id, name: p.name, capacity: String(p.capacity) })),
  }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const setDay = (i, patch) => setF((x) => ({ ...x, days: x.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) }));
  const setPlace = (i, patch) => setF((x) => ({ ...x, places: x.places.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const save = async (e) => {
    e.preventDefault();
    const places = f.places.filter((p) => p.name.trim()).map((p) => ({ id: p.id, name: p.name.trim(), capacity: Number(p.capacity) || 1 }));
    const days = f.days.filter((d) => d.closed || d.start || d.end).map((d) => ({ date: d.date, start: d.start, end: d.end, closed: d.closed }));
    setBusy(true);
    try {
      await onSave({
        enabled: !!f.enabled, slotMinutes: Number(f.slotMinutes), dayStart: f.dayStart, dayEnd: f.dayEnd, timezone: f.timezone.trim(), venue: f.venue,
        expiryHours: f.expiryHours === "" ? null : Number(f.expiryHours), reminderMinutes: f.reminderMinutes === "" ? null : Number(f.reminderMinutes), days, places,
      });
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="grid gap-5" noValidate>
      {!data.hasDates && (
        <Banner tone="warn" title="This event has no dates yet">
          Meeting times come from the event's dates. Set them in <Link to="/admin/events" className="font-semibold underline">Settings</Link> first; until then there are no times to pick.
        </Banner>
      )}
      <Card className="grid gap-4 p-5">
        <Switch label={`Meetings at ${eventName}`} checked={!!f.enabled} onChange={(v) => setF((x) => ({ ...x, enabled: v }))} disabled={busy}
          description="On: people with a pass for this event can request meetings in the app and on the website app. Off: the app shows that meetings aren't open yet." />
        <p className="text-[13px] text-[#6B6688]">
          {data.slotCount ? `${data.slotCount} meeting times across ${data.days.filter((d) => !d.closed).length} day${data.days.filter((d) => !d.closed).length === 1 ? "" : "s"}` : "No meeting times yet"}
          {" · "}{data.tableCount ? `${data.tableCount} table${data.tableCount === 1 ? "" : "s"}` : "no meeting places: people agree a spot themselves"}
        </p>
      </Card>

      <Card className="grid gap-4 p-5">
        <h2 className="text-[15px] font-bold text-[#151035]">When people can meet</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Each day from" hint="Local event time.">{(id) => <Input id={id} type="time" value={f.dayStart} onChange={set("dayStart")} disabled={busy} />}</Field>
          <Field label="Until">{(id) => <Input id={id} type="time" value={f.dayEnd} onChange={set("dayEnd")} disabled={busy} />}</Field>
          <Field label="Slot length (minutes)" hint="10 to 120, in steps of 5.">{(id) => <Input id={id} type="number" min="10" max="120" step="5" value={f.slotMinutes} onChange={set("slotMinutes")} disabled={busy} />}</Field>
          <Field label="Time zone" hint="e.g. America/Toronto, America/Vancouver.">{(id) => <Input id={id} value={f.timezone} onChange={set("timezone")} disabled={busy} />}</Field>
        </div>
        {f.days.length > 0 && (
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold text-[#151035]">Different hours on a day (optional)</p>
            {f.days.map((d, i) => (
              <div key={d.date} className="flex flex-wrap items-center gap-3">
                <span className="w-32 text-[13px] text-[#4A4566]">{d.label}</span>
                <Input type="time" aria-label={`${d.label} from`} value={d.start} onChange={(e) => setDay(i, { start: e.target.value })} disabled={busy || d.closed} className="w-32" />
                <Input type="time" aria-label={`${d.label} until`} value={d.end} onChange={(e) => setDay(i, { end: e.target.value })} disabled={busy || d.closed} className="w-32" />
                <Switch size="sm" label="No meetings this day" checked={d.closed} onChange={(v) => setDay(i, { closed: v })} disabled={busy} />
              </div>
            ))}
            <p className="text-[12px] text-[#6B6688]">Empty times use the hours above.</p>
          </div>
        )}
      </Card>

      <Card className="grid gap-4 p-5">
        <div>
          <h2 className="text-[15px] font-bold text-[#151035]">Meeting places</h2>
          <p className="mt-1 text-[13px] text-[#6B6688]">A confirmed meeting gets the first free table automatically, never two meetings at one table. With no places, a meeting says "Meet at: to be agreed" and the two people type a spot.</p>
        </div>
        {f.places.map((p, i) => (
          <div key={i} className="flex flex-wrap items-end gap-3">
            <Field label="Place" className="min-w-[220px] flex-1">{(id) => <Input id={id} value={p.name} onChange={(e) => setPlace(i, { name: e.target.value })} placeholder="e.g. Meeting lounge" disabled={busy} />}</Field>
            <Field label="Tables" className="w-28">{(id) => <Input id={id} type="number" min="1" max="200" value={p.capacity} onChange={(e) => setPlace(i, { capacity: e.target.value })} disabled={busy} />}</Field>
            <Button icon={Trash2} onClick={() => setF((x) => ({ ...x, places: x.places.filter((_, j) => j !== i) }))} disabled={busy}>Remove</Button>
          </div>
        ))}
        <div><Button icon={Plus} onClick={() => setF((x) => ({ ...x, places: [...x.places, { id: "", name: "", capacity: "1" }] }))} disabled={busy}>Add a place</Button></div>
      </Card>

      <Card className="grid gap-4 p-5">
        <h2 className="text-[15px] font-bold text-[#151035]">Emails and timing</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Venue" hint="Shown in meeting emails and the calendar file. Empty: the event's city.">{(id) => <Input id={id} value={f.venue} onChange={set("venue")} disabled={busy} />}</Field>
          <Field label="Requests expire after (hours)" hint="Empty: the usual 48. Always at the proposed time at the latest.">{(id) => <Input id={id} type="number" min="1" max="720" value={f.expiryHours} onChange={set("expiryHours")} placeholder="48" disabled={busy} />}</Field>
          <Field label="Reminder before a meeting (minutes)" hint="Empty: the usual 15. 0: no reminder.">{(id) => <Input id={id} type="number" min="0" max="240" value={f.reminderMinutes} onChange={set("reminderMinutes")} placeholder="15" disabled={busy} />}</Field>
        </div>
      </Card>
      <div><Button variant="primary" type="submit" loading={busy}>Save meeting settings</Button></div>
    </form>
  );
}

/* The numbers, matchmaking weights and wording every event shares. Staff read; management save. */
const NUMBERS = [
  ["defaultRequestCap", "Requests a full-access pass can send", "Per event, when the ticket doesn't say."],
  ["roleRequestCap", "Requests for speakers, exhibitors, staff", "Also media, volunteers and vendors."],
  ["expiryHours", "A request expires after (hours)", ""],
  ["reminderMinutes", "Reminder before a meeting (minutes)", ""],
  ["maxProposedSlots", "Times a request can propose", ""],
];
function SharedNumbers() {
  const toast = useToast();
  const { isManagement } = useAdmin();
  const { data, error, loading, reload } = useApi("/admin/meetings/config");
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  if (loading || error || !data?.config) return null;
  const c = edit || { ...Object.fromEntries(NUMBERS.map(([k]) => [k, String(data.config[k])])), weights: Object.fromEntries(Object.entries(data.config.weights).map(([k, v]) => [k, String(v)])),
    advanced: JSON.stringify({ wording: data.config.wording, complements: data.config.complements, topics: data.config.topics }, null, 2) };
  const change = (patch) => setEdit({ ...c, ...patch });
  const save = async () => {
    let advanced;
    try { advanced = JSON.parse(c.advanced); } catch { toast.error("The wording box isn't valid JSON. Check the commas and quotes."); return; }
    setBusy(true);
    try {
      await api.put("/admin/meetings/config", { ...Object.fromEntries(NUMBERS.map(([k]) => [k, Number(c[k])])), weights: Object.fromEntries(Object.entries(c.weights).map(([k, v]) => [k, Number(v)])),
        wording: advanced.wording, complements: advanced.complements, topics: advanced.topics });
      toast.success("Saved for every event."); setEdit(null); reload();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const off = !isManagement || busy;
  return (
    <Card className="grid gap-4 p-5">
      <div>
        <h2 className="text-[15px] font-bold text-[#151035]">For every event</h2>
        <p className="mt-1 text-[13px] text-[#6B6688]">The usual numbers, how matchmaking scores people, and the words the apps show. {isManagement ? "Changes apply at once, with no app update." : "Only management can change these."}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {NUMBERS.map(([k, label, hint]) => (
          <Field key={k} label={label} hint={hint}>{(id) => <Input id={id} type="number" value={c[k]} onChange={(e) => change({ [k]: e.target.value })} disabled={off} />}</Field>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer text-[13px] font-semibold text-[#151035]">Matchmaking weights (points per reason)</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
          {Object.keys(c.weights).map((k) => (
            <Field key={k} label={k}>{(id) => <Input id={id} type="number" value={c.weights[k]} onChange={(e) => change({ weights: { ...c.weights, [k]: e.target.value } })} disabled={off} />}</Field>
          ))}
        </div>
      </details>
      <details>
        <summary className="cursor-pointer text-[13px] font-semibold text-[#151035]">Wording, "looking for" pairs and topics (advanced)</summary>
        <Textarea rows={14} className="mt-3 font-mono text-[12px]" value={c.advanced} onChange={(e) => change({ advanced: e.target.value })} disabled={off} aria-label="Wording, pairs and topics as JSON" />
      </details>
      {isManagement && <div><Button onClick={save} loading={busy} disabled={!edit}>Save for every event</Button></div>}
    </Card>
  );
}

/* ---------------- Pre-matched ---------------- */

function PrematchedTab({ eventKey }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(`/admin/meetings/prematched?eventKey=${q(eventKey)}`);
  const [draft, setDraft] = useState(null);   // { suggestions, slots, unmatched } from Suggest, edited before Send
  const [busy, setBusy] = useState("");
  const [results, setResults] = useState(null);
  if (loading) return <LoadingState />;
  if (error) return notDeployed(error) ? <NotLive /> : <ErrorState error={error} onRetry={reload} />;
  const people = data.people || [];
  const suggest = async () => {
    setBusy("suggest"); setResults(null);
    try {
      const out = await api.post("/admin/meetings/prematched/suggest", { eventKey });
      setDraft({ slots: out.slots || [], unmatched: out.unmatched || [], rows: (out.suggestions || []).map((s, i) => ({ key: i, on: true, for: s.for, with: s.with, slot: s.slot.id, reason: s.reason, options: [{ person: s.with, reason: s.reason }, ...(s.alternatives || [])] })) });
      if (!out.suggestions?.length) toast.success("Nothing to suggest: everyone's pre-matched meetings are proposed or confirmed.");
    } catch (err) { toast.error(err); } finally { setBusy(""); }
  };
  const setRow = (key, patch) => setDraft((d) => ({ ...d, rows: d.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
  const chosen = (draft?.rows || []).filter((r) => r.on);
  const send = async () => {
    setBusy("send");
    try {
      const out = await api.post("/admin/meetings/prematched/send", { eventKey, pairs: chosen.map((r) => ({ forUserId: r.for.id, withUserId: r.with.id, slot: r.slot, reason: r.reason })) });
      setResults(out); setDraft(null); reload();
      toast.success(`${out.sent} meeting${out.sent === 1 ? "" : "s"} sent.`);
    } catch (err) {
      // Every pair refused: the server says why for each.
      if (err?.data?.results) { setResults(err.data); toast.error("None of these could be sent. See why below."); } else toast.error(err);
    } finally { setBusy(""); }
  };
  return (
    <div className="grid gap-5">
      {!data.enabled && <Banner tone="warn" title="Meetings are off for this event">Switch them on in the Settings tab before suggesting matches.</Banner>}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#151035]">People with pre-matched meetings included</h2>
            <p className="mt-1 text-[13px] text-[#6B6688]">From their pass (set per ticket in <Link to="/admin/content/tickets" className="font-semibold text-[#9D1D63] hover:underline">Tickets</Link>). Proposed: sent and waiting for both people to confirm.</p>
          </div>
          <Button variant="primary" icon={Sparkles} onClick={suggest} loading={busy === "suggest"} disabled={!data.enabled || !!busy || !people.some((p) => p.remaining > 0)}>Suggest matches</Button>
        </div>
        {people.length === 0 ? (
          <EmptyState className="mt-4" icon={Users} title="Nobody yet" body="No one on the app holds a pass for this event that includes pre-matched meetings." />
        ) : (
          <TableWrap className="mt-4">
            <thead><tr><th>Person</th><th>Included</th><th>Proposed</th><th>Confirmed</th><th>Still to arrange</th></tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.person.id}>
                  <td><span className="font-semibold text-[#151035]">{p.person.name}</span><span className="block text-[12px] text-[#6B6688]">{who(p.person)}</span></td>
                  <td className="tabular-nums">{p.included}</td><td className="tabular-nums">{p.proposed}</td><td className="tabular-nums">{p.confirmed}</td>
                  <td>{p.remaining > 0 ? <Badge tone="warn">{p.remaining}</Badge> : <Badge tone="good">All arranged</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>

      {draft && draft.rows.length > 0 && (
        <Card className="p-5">
          <h2 className="text-[15px] font-bold text-[#151035]">Review before sending</h2>
          <p className="mt-1 text-[13px] text-[#6B6688]">Change who they meet or when, untick any you don't want. Nothing has been sent. Send creates the meetings and tells both people, who each confirm or ask for another time.</p>
          <TableWrap className="mt-4">
            <thead><tr><th>Send</th><th>For</th><th>Meets</th><th>When</th><th>Why</th></tr></thead>
            <tbody>
              {draft.rows.map((r) => (
                <tr key={r.key}>
                  <td><input type="checkbox" aria-label={`Send the meeting for ${r.for.name}`} checked={r.on} onChange={(e) => setRow(r.key, { on: e.target.checked })} /></td>
                  <td><span className="font-semibold text-[#151035]">{r.for.name}</span><span className="block text-[12px] text-[#6B6688]">{who(r.for)}</span></td>
                  <td>
                    <Select aria-label="Who they meet" value={r.with.id} disabled={!r.on}
                      onChange={(e) => { const o = r.options.find((x) => x.person.id === e.target.value); if (o) setRow(r.key, { with: o.person, reason: o.reason }); }}>
                      {r.options.map((o) => <option key={o.person.id} value={o.person.id}>{o.person.name}{who(o.person) ? ` (${who(o.person)})` : ""}</option>)}
                    </Select>
                  </td>
                  <td>
                    <Select aria-label="When" value={r.slot} disabled={!r.on} onChange={(e) => setRow(r.key, { slot: e.target.value })}>
                      {draft.slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </Select>
                  </td>
                  <td className="max-w-[260px] text-[13px] text-[#4A4566]">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" icon={Send} onClick={send} loading={busy === "send"} disabled={!chosen.length || !!busy}>Send {chosen.length} meeting{chosen.length === 1 ? "" : "s"}</Button>
            <Button onClick={() => setDraft(null)} disabled={!!busy}>Discard</Button>
          </div>
        </Card>
      )}
      {draft?.unmatched?.length > 0 && (
        <Banner tone="warn" title="No match found for some people">
          {draft.unmatched.map((u) => `${u.person.name} (${u.missing} left): ${u.why}`).join(" · ")}
        </Banner>
      )}
      {results && results.failed > 0 && (
        <Banner tone="warn" title={`${results.failed} not sent`}>
          {results.results.filter((r) => !r.ok).map((r, i) => <span key={i} className="block">{r.error}</span>)}
        </Banner>
      )}
    </div>
  );
}

/* ---------------- All meetings ---------------- */

function AllTab({ eventKey }) {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);
  const term = useDebounced(search.trim(), 300);
  const path = useMemo(() => {
    const p = new URLSearchParams({ eventKey, page: String(page) });
    if (status) p.set("status", status);
    if (kind) p.set("prematched", kind);
    if (term) p.set("q", term);
    return `/admin/meetings?${p}`;
  }, [eventKey, status, kind, term, page]);
  const { data, error, loading, reload } = useApi(path);
  if (error && !data) return notDeployed(error) ? <NotLive /> : <ErrorState error={error} onRetry={reload} />;
  const counts = data?.counts || {};
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status" className="w-56">
          {(id) => (
            <Select id={id} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {Object.keys(STATUS_LABEL).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}{counts[k] ? ` (${counts[k]})` : ""}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Kind" className="w-48">
          {(id) => (
            <Select id={id} value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
              <option value="">All</option><option value="true">Pre-matched</option><option value="false">Requested by people</option>
            </Select>
          )}
        </Field>
        <Field label="Search a name, email or company" className="min-w-[240px] flex-1">
          {(id) => <Input id={id} type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search" />}
        </Field>
      </div>
      {loading ? <LoadingState /> : !data.meetings.length ? (
        <EmptyState icon={status || kind || term ? Search : CalendarClock} title={status || kind || term ? "No meetings match" : "No meetings yet"}
          body={status || kind || term ? "Try another status or search." : "Meetings show here as soon as people request them or you send pre-matched ones."} />
      ) : (
        <>
          <TableWrap>
            <thead><tr><th>Who</th><th>With</th><th>When</th><th>Where</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.meetings.map((m) => (
                <tr key={m.id}>
                  <td><span className="font-semibold text-[#151035]">{m.from.name}</span><span className="block text-[12px] text-[#6B6688]">{m.from.email}</span></td>
                  <td><span className="font-semibold text-[#151035]">{m.to.name}</span><span className="block text-[12px] text-[#6B6688]">{m.to.email}</span></td>
                  <td className="text-[13px]">{m.when || "—"}{m.changeProposed && <span className="block text-[12px] text-[#6B6688]">A new time is proposed</span>}</td>
                  <td className="text-[13px]">{m.place || (m.status === "confirmed" ? "To be agreed" : "—")}</td>
                  <td>
                    <Badge tone={STATUS_TONE[m.status] || "neutral"}>{STATUS_LABEL[m.status] || m.status}</Badge>
                    {m.prematched && <Badge className="ml-1" tone="purple">Pre-matched</Badge>}
                    {m.status === "pending" && m.awaiting.length > 0 && <span className="mt-1 block text-[12px] text-[#6B6688]">Waiting for {m.awaiting.join(" and ")}</span>}
                    {m.cancelledByStaff && <span className="mt-1 block text-[12px] text-[#6B6688]">By the team</span>}
                  </td>
                  <td className="text-right">{m.canCancel && <Button size="sm" onClick={() => setCancelling(m)}>Cancel</Button>}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="flex items-center justify-between text-[13px] text-[#6B6688]">
            <span>{data.total} meeting{data.total === 1 ? "" : "s"}</span>
            {pages > 1 && (
              <span className="flex items-center gap-2">
                <Button size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Previous</Button>
                Page {page} of {pages}
                <Button size="sm" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
              </span>
            )}
          </div>
        </>
      )}
      <ConfirmDialog open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel this meeting?" confirmLabel="Cancel the meeting"
        body={cancelling ? `${cancelling.from.name} and ${cancelling.to.name}${cancelling.status === "confirmed" ? " will both be told." : ". It hasn't been confirmed yet, so nobody is notified."}` : ""}
        onConfirm={async () => { await api.post(`/admin/meetings/${cancelling.id}/cancel`, {}); toast.success("Cancelled."); reload(); }} />
    </div>
  );
}

export default function EventMeetings() {
  const { current } = useAdminEvent();
  const eventKey = keyOf(current);
  const [tab, setTab] = useState("prematched");
  if (!current) return <EmptyState icon={CalendarClock} title="Choose an event" body="Pick the event in the top bar." />;
  return (
    <>
      <PageHeader title="Meetings"
        description={`Meetings between people at ${current.name}: when and where they can meet, every meeting, and the pre-matched meetings the team arranges.`} />
      <Tabs label="Meetings" value={tab} onChange={setTab} tabs={[{ key: "prematched", label: "Pre-matched" }, { key: "all", label: "All meetings" }, { key: "settings", label: "Settings" }]} />
      {tab === "prematched" && <PrematchedTab key={eventKey} eventKey={eventKey} />}
      {tab === "all" && <AllTab key={eventKey} eventKey={eventKey} />}
      {tab === "settings" && <SettingsTab key={eventKey} eventKey={eventKey} eventName={current.name} />}
    </>
  );
}
