import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Info } from "lucide-react";
import { api } from "../api";
import { useApi } from "../hooks";
import { useToast } from "../toastContext";
import { Banner, Button, Drawer, Field, Input, Select } from "../ui";
import { accessLabel, accessSummary, eventPassBody, eventPassTypes, isEventPassKey, reachLabel, typeOptionLabel } from "./passTypes";

// The four passes on sale (Oct 19 2026; Discover and Session are retired). Speaker Passes come from Admin › Speaker passes.
const TIERS = [["connect", "Connect"], ["influence", "Influence"], ["power", "Power"], ["apex", "Apex"]];
const EMPTY = { name: "", email: "", tier: "power" };

/** Management: a quick free pass with no email (speakers, guests, the App Review account). To email someone their
    pass (with the PDF, Wallet and RSVP button), use People & passes › Give a pass instead. */
export function CompTicketDrawer({ open, onClose, onCreated, eventKey = "", eventName = "" }) {
  // These four passes are TTFC 2026's. Dec 10 2026 (the owner): "This should depend on the type of pass issued and not
  // on staff issued or comp pass.", so on another event the pass is one of that event's ticket types (passTypes.js)
  // and its app access follows the type. A server from before this refuses another event's quick pass: its answer is shown.
  const otherEvent = isEventPassKey(eventKey);
  const typesApi = useApi(open && otherEvent ? `/admin/ticket-types?eventKey=${encodeURIComponent(eventKey)}` : null);
  const types = eventPassTypes(typesApi.data?.ticketTypes);
  const [slug, setSlug] = useState("");
  const type = types.find((t) => t.slug === slug) || types[0] || null;
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [made, setMade] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const close = () => { setForm(EMPTY); setMade(null); onClose(); };

  async function create() {
    setSaving(true);
    try {
      const r = await api.post("/console/tickets/complimentary", otherEvent
        ? { name: form.name, email: form.email, ...eventPassBody(eventKey, type?.slug || "") }
        : { ...form, ...(eventKey ? { eventKey } : {}) });
      setMade(r);
      onCreated?.();
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  }

  const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast.success("Copied"), () => {});

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Quick free pass (no email)"
      description="A free pass for a speaker, guest or the App Review account, with no email. It works in the app, on the website and at the door."
      footer={made
        ? <Button variant="primary" onClick={close}>Done</Button>
        : <><Button variant="primary" loading={saving} disabled={otherEvent && !type} onClick={create}>Create pass</Button><Button variant="ghost" onClick={close}>Cancel</Button></>}
    >
      {made ? (
        <div className="space-y-4">
          <Banner tone="good" title="Pass created">
            {made.name} can sign in to the app with <b>Sign in with ticket ID</b>, or with a sign-in link sent to {made.email}.
            {made.ticketTypeName ? ` It is a ${made.ticketTypeName} pass${eventName ? ` for ${eventName}` : ""}. App access: ${accessLabel(made)}${reachLabel(made) ? `, messages ${reachLabel(made).toLowerCase()}` : ""}.` : ""}
          </Banner>
          <dl className="grid grid-cols-[auto,1fr,auto] items-center gap-x-4 gap-y-3 text-sm">
            <dt className="text-ttfc-muted">Last name</dt><dd className="font-semibold">{made.lastName}</dd>
            <dd><Button size="sm" variant="ghost" icon={Copy} onClick={() => copy(made.lastName)}>Copy</Button></dd>
            <dt className="text-ttfc-muted">Ticket ID</dt><dd className="font-mono font-semibold">{made.ticketId}</dd>
            <dd><Button size="sm" variant="ghost" icon={Copy} onClick={() => copy(made.ticketId)}>Copy</Button></dd>
          </dl>
        </div>
      ) : (
        <div className="space-y-4">
          {otherEvent && typesApi.data && !types.length && (
            <Banner tone="warn" title={`${eventName || "This event"} has no tickets on sale`}>
              A quick free pass is one of the event's ticket types. Add one in{" "}
              <Link to="/admin/content/tickets" onClick={close} className="font-semibold text-ttfc-pink hover:underline">Tickets & prices</Link> first.
            </Banner>
          )}
          {otherEvent && typesApi.error && !typesApi.data && (
            <Banner tone="warn" title="Couldn't load this event's ticket types">{typesApi.error.message}</Banner>
          )}
          <Banner tone="info" icon={Info} title="Want them to get an email?">
            Nothing is emailed from here. To send someone their pass with the PDF, Apple Wallet and the RSVP button, use{" "}
            <Link to="/admin/issued-passes" onClick={close} className="font-semibold text-ttfc-pink hover:underline">Give a pass</Link>.
          </Banner>
          <Field label="Full name" hint="First and last name. They sign in with the last name.">
            {(id) => <Input id={id} value={form.name} onChange={set("name")} placeholder="App Review" />}
          </Field>
          <Field label="Email" hint="Sign-in links go here. No email is sent when you create the ticket.">
            {(id) => <Input id={id} type="email" value={form.email} onChange={set("email")} placeholder="appreview@thetechfestival.com" />}
          </Field>
          {otherEvent ? (
            <Field label={`Pass (${eventName || "this event"}'s ticket types)`} hint={type ? accessSummary(type) : undefined}>
              {(id) => (
                <Select id={id} value={type?.slug || ""} onChange={(e) => setSlug(e.target.value)} disabled={!types.length}>
                  {!types.length && <option value="">{typesApi.loading ? "Loading…" : "No ticket types"}</option>}
                  {types.map((t) => <option key={t.slug} value={t.slug}>{typeOptionLabel(t)}</option>)}
                </Select>
              )}
            </Field>
          ) : (
            <Field label="Pass">
              {(id) => (
                <Select id={id} value={form.tier} onChange={set("tier")}>
                  {TIERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              )}
            </Field>
          )}
        </div>
      )}
    </Drawer>
  );
}
