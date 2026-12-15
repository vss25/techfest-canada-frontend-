import { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarCheck, Camera, Check, Copy, Eye, FileText, Hand, Mail, MailCheck, Paperclip, Pencil, Search, Send, Star, TicketPlus, Trash2 } from "lucide-react";
import { useApi } from "../hooks";
import { api } from "../api";
import { useAdmin } from "../adminContext";
import { Link } from "react-router-dom";
import { useAdminEvent } from "../eventContext";
import { useToast } from "../toastContext";
import { useInitialQuery } from "../search/deepLink";
import {
  Badge, Banner, Button, ConfirmDialog, Drawer, EmptyState, ErrorState, Field, IconButton, Input, LoadingState, PageHeader,
  Select, StatTile, TableWrap, focusRing,
} from "../ui";
import { num, when } from "../format";
import { EmailFrame, ListField } from "./SpeakerEmailCompose";
import { listText, useLivePreview } from "./speakerEmailHooks";
import { ManualDrawer, PdfModal } from "./ExhibitorManual";
import { PassTemplateDrawer } from "./PassEmailTemplates";
import { EmailCopyEditor, EmailPreview } from "./EmailCopyEditor";
import { EXTRAS } from "../people/peopleMeta";
import { MediaMark } from "../people/MediaBadges";
import { MEDIA, MEDIA_HELP, passRowMedia } from "../people/mediaMark";
import {
  accessSummary, eventPassBody, eventPassTypes, isEmailNotReady, isEventPassKey, previewKnowsEventPass, typeChange,
  typeOptionLabel, typeOptions,
} from "./passTypes";

/* =========================================================
   Admin → People & passes → Give a pass / Exhibitor passes
   A pass for anyone, like the Speaker Pass: staff choose the
   person, their email(s), the pass (Connect, Influence, Power,
   Apex or the internal Speaker Pass), the name printed on it, its
   meals and events (CxO Breakfasts, luncheons, the Gala Dinner,
   the Awards Night: each Automatic, Yes or No), whether the email
   has an RSVP button, and the email's wording, with a live
   preview. Then Preview & send (To / Cc can change per send).
   The pass gets a new ticket ID that works everywhere: the apps
   (last name + ticket ID), the RSVP page, Apple Wallet, check-in.
   Exhibitor passes are the same, plus the exhibitor's booth: the
   email carries the Exhibitor Manual & return form as a PDF,
   filled in with their booth (ExhibitorManual.jsx: every word of
   the manual and the default email wording can be changed).
   Backend (all under /console/issued-passes or /console/exhibitor-passes):
     GET /tiers, GET /, POST /preview, POST /, PATCH /:id,
     GET|POST /:id/preview, POST /:id/send, DELETE /:id
     exhibitors: GET|PUT /email, GET|PUT /manual, POST /manual/preview, GET /:id/manual.pdf
   Nothing is emailed without a send click. After Create pass the
   send preview opens straight away.
   Staff (not management) may give a single pass on Give a pass:
   create it, then send it (GET / answers canIssue; the server limits
   them to one at a time). Editing, deleting, the email template and
   exhibitor passes are management only.
   Who it's for (Oct 20 2026, Give a pass only): VIP, Media and
   Volunteer chips. VIP and Media are saved on the pass (the account
   that claims it is a VIP / Media too) and pick the Power Pass;
   Volunteer picks the Connect Pass (the Volunteer type itself is on
   their app account: People, management). Staff can still change the
   pass, and a pass already given never changes by itself. On
   Automatic VIPs get the CxO Breakfasts, Media (Oct 23 2026) Power
   Pass privileges with the CxO Breakfasts on any pass: the form's
   "Automatic (Yes / No)" comes from the server's preview, which knows
   the marks. Edit switches Media Yes / No on a pass already given.
   The list shows the dark-blue Media mark for whoever holds a pass
   that is Media (People's answer, else the pass's own mark), on Give
   a pass and Exhibitor passes alike.
   Another event's passes (Dec 10 2026, the owner: "This should depend on the
   type of pass issued and not on staff issued or comp pass."; sponsor staff:
   "we will pick from one of the pass type"): with an event other than TTFC 2026
   chosen in the top bar, Give a pass lists that event's ticket types
   (GET /admin/ticket-types?eventKey=, the ones on sale, by name) with each
   type's app access and who it can message, and sends { eventKey, ticketType }
   instead of `tier` (passTypes.js). No meals, RSVP button or 2026 tiers on
   those. Their pass email isn't sent yet (the server answers 409
   event_email_not_ready; previews carry `warning`), so the page shows that
   and offers no Send. A server from before this would quietly make a 2026
   pass, so the page first asks its preview (does it answer `warning`?) and
   stays as it was when it doesn't. TTFC 2026 is unchanged.
========================================================= */

const KINDS = {
  issued: {
    base: "/console/issued-passes",
    title: "Give a pass",
    description: "Give anyone a pass: pick the pass, the name on it and the email's wording, create it, check the preview, then send. Each pass gets its own ticket ID for the apps, RSVP, Apple Wallet and check-in.",
    create: "Issue a pass",
    who: "pass",
    booth: false,
  },
  exhibitor: {
    base: "/console/exhibitor-passes",
    title: "Exhibitor passes",
    description: "Passes for the people on each exhibitor's booth: the same pass email, with the Exhibitor Manual & return form attached as a PDF, filled in with their company and booth. Change any word of the email or the manual, preview both, then send.",
    create: "Issue an exhibitor pass",
    who: "exhibitor pass",
    booth: true,
  },
};

const plural = (n, one, many = `${one}s`) => `${num(n || 0)} ${n === 1 ? one : many}`;
const shortDay = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
const AUTO_EXTRAS = Object.fromEntries(EXTRAS.map((x) => [x.key, "auto"]));
const EMPTY = { name: "", email: "", title: "", company: "", tier: "", label: "", rsvp: true, extras: AUTO_EXTRAS, subject: "", headline: "", message: "", booth: "", zone: "", passes: "" };
// The pass's meals and events: Automatic (the pass's rule), or Yes / No for this pass.
const extraKey = (v) => (v === true ? "yes" : v === false ? "no" : "auto");
const extraValue = (k) => (k === "yes" ? true : k === "no" ? false : null);
/** A row's switches → the form's { cxo: "auto" | "yes" | "no", … } (an older server: only cxoBreakfast). */
const extrasForm = (row) => Object.fromEntries(EXTRAS.map((x) => [x.key, extraKey(row?.extras ? row.extras[x.key]?.override : x.key === "cxo" ? row?.cxoBreakfast : null)]));
/** On Automatic, does this pass type include it? (GET /tiers autoExtras; an older server: the CxO row in its list.) */
const autoHas = (tier, key) => (tier?.autoExtras ? !!tier.autoExtras[key] : key === "cxo" && (tier?.includes || []).some(([head]) => /CxO Breakfast/i.test(head)));
const ZONES = ["Zone A - Harbour Ballroom Foyer", "Zone B - Pier 4 & 5 Foyer"];
/** Who the pass is for (Give a pass): `saved` marks go on the pass; Volunteer only picks the pass. */
const MARKS = [
  { key: "vip", label: "VIP", icon: Star, saved: true },
  { key: "media", label: "Media", icon: Camera, saved: true },
  { key: "volunteer", label: "Volunteer", icon: Hand, saved: false },
];
/** The pass each mark picks (GET /tiers markTiers; an older server: these). */
const MARK_TIERS = { vip: "power", media: "power", volunteer: "connect" };
const marksForm = (row) => ({ vip: !!row?.vip, media: !!row?.media, volunteer: false });

const boothText = (b) => [b?.booth && `Booth ${b.booth}`, b?.zone].filter(Boolean).join(" · ");

/** Create or edit a pass: who, which pass, the email's wording; live preview on the right. */
function PassDrawer({ kind, row, tiers, defaultTier, defaultLabel, markTiers = MARK_TIERS, emailFields = {}, eventPass = null, onClose, onSaved }) {
  const toast = useToast();
  const BASE = kind.base;
  // An event's pass (Dec 10 2026): one of the event's ticket types instead of a 2026 tier. `eventPass` = { eventKey, eventName, types }.
  const types = eventPass ? typeOptions(eventPass.types, row?.eventPass ? row.ticketType : "", row?.tierLabel) : [];
  const [slug, setSlug] = useState(() => (row?.eventPass ? row.ticketType : types[0]?.slug || ""));
  const type = types.find((t) => t.slug === slug) || null;
  const [form, setForm] = useState(() => (row ? {
    // Every field of this pass's own email wording, then the pass itself.
    ...(row.copy || {}),
    name: row.name, email: listText(row.emails), title: row.title, company: row.company, tier: row.tier, label: row.label,
    rsvp: row.rsvp, extras: extrasForm(row), subject: row.copy?.subject || "", headline: row.copy?.headline || "", message: row.copy?.message || "",
    booth: row.booth?.booth || "", zone: row.booth?.zone || "", passes: row.booth?.passes || "",
  } : { ...EMPTY, tier: defaultTier || "influence" }));
  const [saving, setSaving] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [marks, setMarks] = useState(() => marksForm(row));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const complete = form.name.trim().split(/\s+/).length >= 2;
  const { extras, ...fields } = form;
  // New passes send every switch; an edit sends the ones that changed.
  const was = row ? extrasForm(row) : null;
  const sentExtras = Object.fromEntries(EXTRAS.filter((x) => !was || extras[x.key] !== was[x.key]).map((x) => [x.key, extraValue(extras[x.key])]));
  // VIP / Media on the pass (Give a pass only): a new pass sends both, an edit the ones that changed.
  const wasMarks = marksForm(row);
  const sentMarks = kind.booth ? {} : Object.fromEntries(MARKS.filter((m) => m.saved && (!row || marks[m.key] !== wasMarks[m.key])).map((m) => [m.key, marks[m.key]]));
  const withExtras = { ...fields, ...sentMarks, ...(Object.keys(sentExtras).length ? { extras: sentExtras } : {}) };
  // An event's pass has no 2026 tier, meals or RSVP button: the event and the type's slug go instead (an edit: only a changed type).
  const asEvent = ({ tier, rsvp, extras: _x, booth, zone, passes, ...rest }) => ({ ...rest, ...(row ? typeChange(row, eventPass.eventKey, slug) : eventPassBody(eventPass.eventKey, slug)) }); // eslint-disable-line no-unused-vars
  const body = eventPass ? asEvent(withExtras) : kind.booth ? withExtras : (({ booth, zone, passes, ...rest }) => rest)(withExtras); // eslint-disable-line no-unused-vars
  // The preview always gets every switch (the server shows the pass as it would be saved).
  const allExtras = Object.fromEntries(EXTRAS.map((x) => [x.key, extraValue(extras[x.key])]));
  const preview = useLivePreview(`${BASE}/preview`, eventPass
    ? { ...(complete ? body : { ...body, name: "Jane Doe" }), ...eventPassBody(eventPass.eventKey, slug), vip: marks.vip, media: marks.media }
    : { ...(complete ? body : { ...body, name: "Jane Doe" }), ...(kind.booth ? {} : { vip: marks.vip, media: marks.media }), extras: allExtras },
  { enabled: !eventPass || !!slug });
  const tier = tiers.find((t) => t.key === form.tier);
  const setExtra = (key) => (e) => setForm((f) => ({ ...f, extras: { ...f.extras, [key]: e.target.value } }));
  // On Automatic: the server's preview (it knows the VIP / Media marks: a VIP gets the CxO Breakfasts, Media all four),
  // else the pass type's own rule while it loads.
  const autoOn = (key) => (typeof preview.data?.extras?.[key]?.auto === "boolean" ? preview.data.extras[key].auto : autoHas(tier, key));
  /** A mark on or off. Switching one on picks its pass for a new pass (VIP / Media: Power; Volunteer: Connect, unless
      VIP or Media is on too); staff can still change the pass. An edit never changes the pass. */
  const toggleMark = (key) => {
    const next = { ...marks, [key]: !marks[key] };
    setMarks(next);
    if (row || !next[key] || eventPass) return;
    const pick = next.vip || next.media ? markTiers.vip || "power" : next.volunteer ? markTiers.volunteer || "connect" : "";
    if (pick && tiers.some((t) => t.key === pick)) setForm((f) => ({ ...f, tier: pick }));
  };
  // What the email lists: the server's preview (with these switches), else the pass type's own list.
  const includes = preview.data?.includes || (eventPass ? type?.inclusions || [] : (tier?.includes || []).map(([head]) => head));
  const attachment = preview.data?.attachments?.[0];

  const save = async () => {
    setSaving(true);
    try {
      const r = row ? await api.patch(`${BASE}/${encodeURIComponent(row.id)}`, body) : await api.post(BASE, body);
      toast.success(row ? "Pass saved" : `Pass created for ${form.name.trim()}. Nothing has been emailed yet.`);
      onSaved(r.row, !row);
      onClose();
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      width="max-w-5xl"
      title={row ? `Edit ${row.name}'s pass` : kind.create}
      description={row ? `Ticket ${row.ticketId}` : "Creates a pass with its own ticket ID. The send preview opens next; nothing is emailed until you click Send."}
      footer={(
        <>
          <Button variant="primary" icon={row ? Pencil : TicketPlus} loading={saving} disabled={!complete || !form.email.trim() || (!!eventPass && !slug)} onClick={save}>
            {row ? "Save changes" : "Create pass"}
          </Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </>
      )}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <Field label="Full name" hint="First and last: the app sign-in uses the last name.">
            {(id) => <Input id={id} value={form.name} onChange={set("name")} placeholder="Jane Doe" autoComplete="off" />}
          </Field>
          <ListField label="Email" hint="Several addresses? Separate them with commas: everyone gets the same email."
            value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="jane@company.com" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title (optional)">{(id) => <Input id={id} value={form.title} onChange={set("title")} placeholder="Chief Technology Officer" />}</Field>
            <Field label={kind.booth ? "Exhibiting company" : "Company (optional)"} hint={kind.booth ? "On page 1 of the manual and the booth sign." : undefined}>
              {(id) => <Input id={id} value={form.company} onChange={set("company")} placeholder="Acme Inc." />}
            </Field>
          </div>
          {kind.booth && (
            <div className="grid gap-4 sm:grid-cols-[110px_minmax(0,1fr)_110px]">
              <Field label="Booth no.">{(id) => <Input id={id} value={form.booth} onChange={set("booth")} placeholder="07" maxLength={20} />}</Field>
              <Field label="Zone / location">
                {(id) => (
                  <>
                    <Input id={id} list="exhibitor-zones" value={form.zone} onChange={set("zone")} placeholder={ZONES[0]} maxLength={60} />
                    <datalist id="exhibitor-zones">{ZONES.map((z) => <option key={z} value={z} />)}</datalist>
                  </>
                )}
              </Field>
              <Field label="Passes allotted">{(id) => <Input id={id} value={form.passes} onChange={set("passes")} placeholder="4" maxLength={20} />}</Field>
            </div>
          )}
          {!kind.booth && (
            <fieldset className="rounded-xl border border-ttfc-line px-3 py-3">
              <legend className="px-1 text-sm font-semibold">Who it's for (optional)</legend>
              <div role="group" aria-label="Who it's for" className="flex flex-wrap gap-2">
                {MARKS.filter((m) => !eventPass || m.saved).map((m) => {
                  const on = marks[m.key];
                  const Icon = m.icon;
                  // Media Yes is Media's dark blue, like everywhere else in the panel.
                  const dark = on && m.key === "media";
                  return (
                    <button key={m.key} type="button" aria-pressed={on} onClick={() => toggleMark(m.key)}
                      title={m.key === "media" ? MEDIA_HELP : undefined}
                      style={dark ? { background: MEDIA.bg, borderColor: MEDIA.bg, color: MEDIA.text } : undefined}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${dark ? "" : on ? "border-ttfc-pink/60 bg-ttfc-pink/15 text-ttfc-contrast" : "border-ttfc-line text-ttfc-muted hover:border-ttfc-purple/50 hover:text-ttfc-text"} ${focusRing}`}>
                      {on ? <Check className="h-3 w-3" aria-hidden="true" /> : <Icon className="h-3 w-3" aria-hidden="true" />}
                      {m.label}{m.key === "media" && row ? (on ? ": Yes" : ": No") : ""}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-ttfc-muted">
                {eventPass
                  ? "VIP and Media are saved on the pass: the account that uses it is a VIP / Media too. They don't change the pass or its app access."
                  : row
                  ? `VIP and Media are saved on this pass: the account that uses it is a VIP / Media too. ${MEDIA_HELP}, on any pass; a VIP gets the CxO Breakfasts. Changing them here doesn't change the pass.`
                  : `VIP and Media pick the Power Pass, Volunteer the Connect Pass. You can still change the pass below. ${MEDIA_HELP}, on any pass; a VIP gets the CxO Breakfasts. VIP and Media are saved on the pass; the Volunteer type is set on their app account in People (management).`}
              </p>
            </fieldset>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {eventPass ? (
              <Field label={`Pass (${eventPass.eventName || "this event"}'s ticket types)`} hint={type?.unknown ? "This pass's type isn't on sale for this event any more. Pick another to change it." : accessSummary(type) || undefined}>
                {(id) => (
                  <Select id={id} value={slug} onChange={(e) => setSlug(e.target.value)}>
                    {types.map((t) => <option key={t.slug} value={t.slug}>{t.unknown ? `${t.name} (now)` : typeOptionLabel(t)}</option>)}
                  </Select>
                )}
              </Field>
            ) : (
              <Field label="Pass" hint={tier ? `Access: ${tier.access}` : undefined}>
                {(id) => (
                  <Select id={id} value={form.tier} onChange={set("tier")}>
                    {tiers.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </Select>
                )}
              </Field>
            )}
            <Field label="Name on the pass (optional)" hint="Printed on the pass and in the email.">
              {(id) => <Input id={id} value={form.label} onChange={set("label")} placeholder={eventPass ? type?.name || "" : defaultLabel || tier?.label || ""} maxLength={40} />}
            </Field>
          </div>
          {eventPass && (
            <p className="text-xs leading-relaxed text-ttfc-muted">
              What the holder can do in the app follows the ticket type, like a bought pass. Change a type's app access in Website › Events › Tickets & prices.
            </p>
          )}
          {!eventPass && <fieldset className="rounded-xl border border-ttfc-line px-3 py-3">
            <legend className="px-1 text-sm font-semibold">Meals and events</legend>
            <p className="mb-2.5 text-xs leading-relaxed text-ttfc-muted">
              Automatic follows the pass. Yes or No is for this pass only: it shows in the email, on their ticket in the app and on the RSVP page.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {EXTRAS.filter((x) => tier?.autoExtras || x.key === "cxo").map((x) => (
                <Field key={x.key} label={x.label} hint={extras[x.key] === "auto" ? `Automatic: ${x.auto}.` : undefined}>
                  {(id) => (
                    <Select id={id} value={extras[x.key]} onChange={setExtra(x.key)}>
                      <option value="auto">Automatic ({autoOn(x.key) ? "Yes" : "No"})</option>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </Select>
                  )}
                </Field>
              ))}
            </div>
          </fieldset>}
          {(eventPass ? includes.length > 0 : tier) && (
            <p className="text-xs leading-relaxed text-ttfc-dim">
              Includes: {includes.join(" · ")}
            </p>
          )}
          {!eventPass && <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={form.rsvp} onChange={set("rsvp")} className="mt-0.5 h-4 w-4 accent-ttfc-pink" />
            <span><b>RSVP button in the email</b><span className="block text-xs text-ttfc-muted">Opens the RSVP page with their name and ticket ID filled in. The events offered follow the pass.</span></span>
          </label>}
          <div className="border-t border-ttfc-line pt-4">
            <p className="mb-3 text-sm font-semibold">Email wording for this pass</p>
            <EmailCopyEditor fields={emailFields.fields || []} sections={emailFields.sections || []} value={form}
              onChange={(c) => setForm((f) => ({ ...f, ...c }))} defaults={preview.data?.defaults || {}} placeholders={emailFields.placeholders || []}
              note="For this pass only. Empty fields use Edit email's wording for this pass type (shown in grey). The name on the pass is above." />
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-sm font-semibold">Preview{complete ? "" : " (sample name until you enter theirs)"}</p>
          {preview.data?.warning && <Banner tone="warn" className="mb-3" title="This email can't be sent yet">{preview.data.warning}</Banner>}
          {kind.booth && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-ttfc-line px-3 py-2 text-sm">
              <Paperclip className="h-4 w-4 text-ttfc-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{attachment?.filename || "TTFC_2026_Exhibitor_Manual.pdf"}</span>
              <Button size="sm" variant="ghost" icon={FileText} onClick={() => setPdfOpen(true)}>Preview PDF</Button>
            </div>
          )}
          {preview.error && !preview.data ? <ErrorState error={preview.error} title="Couldn't render the preview" />
            : <div className="lg:sticky lg:top-0"><EmailPreview preview={preview.data} loading={preview.loading} error={preview.data && preview.error} title="Pass email preview" /></div>}
        </div>
      </div>
      {kind.booth && (
        <PdfModal open={pdfOpen} onClose={() => setPdfOpen(false)} title={attachment?.filename?.replace(/\.pdf$/, "") || "Exhibitor Manual"}
          path={`${BASE}/manual/preview`} body={{ company: form.company, booth: form.booth, zone: form.zone, passes: form.passes, name: form.name, title: form.title, email: form.email.split(",")[0]?.trim() || "" }} />
      )}
    </Drawer>
  );
}

/** Preview & send: To and Cc for this send, the email as it'll go out. */
function SendDrawer({ kind, row, canSend, onClose, onSent }) {
  const toast = useToast();
  const BASE = kind.base;
  const [to, setTo] = useState(listText(row.emails));
  const [cc, setCc] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  useEffect(() => {
    api.get(`${BASE}/${encodeURIComponent(row.id)}/preview`).then((r) => setCc(listText(r.cc)), () => setCc(""));
  }, [BASE, row.id]);
  const body = { ...(to.trim() ? { to } : {}), ...(cc !== null ? { cc } : {}) };
  const preview = useLivePreview(`${BASE}/${encodeURIComponent(row.id)}/preview`, body, { enabled: cc !== null });
  const attachment = preview.data?.attachments?.[0];
  // An event's pass (Dec 10 2026): the pass email still shows TTFC 2026's dates and venue, so the server doesn't send it
  // (409 event_email_not_ready; its preview says why in `warning`). Shown plainly, with no Send button.
  const [refused, setRefused] = useState("");
  const notReady = refused || preview.data?.warning
    || (row.eventPass ? "This pass is for another event, and the pass email can't be sent for it from here yet. Give the holder the ticket ID instead." : "");
  const send = async () => {
    let r;
    try {
      r = await api.post(`${BASE}/${encodeURIComponent(row.id)}/send`, body);
    } catch (err) {
      if (!isEmailNotReady(err)) throw err;
      setRefused(err.message);
      return;
    }
    toast.success(`${row.label || row.tierLabel} sent to ${r?.row?.emailSentTo || to}`);
    onSent(r.row);
    onClose();
  };
  return (
    <Drawer
      open
      onClose={onClose}
      width="max-w-2xl"
      title={`${row.name}'s ${row.label || row.tierLabel}`}
      description={`Ticket ${row.ticketId}${row.emailSentAt ? ` · last sent ${shortDay(row.emailSentAt)} to ${row.emailSentTo}` : " · not sent yet"}`}
      footer={canSend && !notReady ? (
        <>
          <Button variant="primary" icon={Send} disabled={!to.trim() || preview.loading || !!preview.error} onClick={() => setConfirm(true)}>
            {row.sentCount ? "Resend" : "Send"}
          </Button>
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </>
      ) : undefined}
    >
      {notReady && <Banner tone="warn" className="mb-4" title="This pass's email can't be sent yet">{notReady}</Banner>}
      {canSend && !notReady && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-ttfc-line px-4 py-3">
          <ListField label="To" hint="Commas between addresses." value={to} onChange={setTo} placeholder="jane@company.com" />
          <ListField label="Cc" hint="For this send." value={cc ?? ""} onChange={setCc} placeholder="Nobody" disabled={cc === null} />
          <p className="text-xs text-ttfc-dim">To change the wording, pass{kind.booth ? ", booth" : ""} or RSVP button, use Edit on the list.{kind.booth ? " The manual's wording is under Edit manual." : ""}</p>
        </div>
      )}
      {kind.booth && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-ttfc-line px-3 py-2 text-sm">
          <Paperclip className="h-4 w-4 text-ttfc-muted" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Attached: {attachment?.filename || "Exhibitor Manual (PDF)"}</span>
          <Button size="sm" variant="ghost" icon={FileText} onClick={() => setPdfOpen(true)}>Open PDF</Button>
        </div>
      )}
      {preview.loading && !preview.data ? <LoadingState label="Loading the preview…" />
        : preview.error && !preview.data ? <ErrorState error={preview.error} title="Couldn't load the preview" />
          : <EmailFrame preview={preview.data} title="Pass email preview" />}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        tone="primary"
        title={`Send ${row.name}'s pass?`}
        body={`To: ${preview.data?.to || to}. Cc: ${listText(preview.data?.cc) || "nobody"}.${kind.booth ? " The Exhibitor Manual PDF is attached." : ""}${row.sentCount ? ` It was already sent ${shortDay(row.emailSentAt)}.` : ""}`}
        confirmLabel={row.sentCount ? "Resend" : "Send"}
        onConfirm={send}
      />
      {kind.booth && (
        <PdfModal open={pdfOpen} onClose={() => setPdfOpen(false)} title={attachment?.filename?.replace(/\.pdf$/, "") || "Exhibitor Manual"}
          path={`${BASE}/${encodeURIComponent(row.id)}/manual.pdf`} />
      )}
    </Drawer>
  );
}

function PassesPage({ kindName }) {
  const kind = KINDS[kindName];
  const BASE = kind.base;
  const toast = useToast();
  const { isManagement } = useAdmin();
  // Exhibitor passes (under Sales) follow the event chosen in the top bar (Nov 20 2026), so a 2027
  // event doesn't list TTFC 2026's exhibitors as its own. Passes made here are TTFC 2026 passes for now.
  const { current: chosenEvent } = useAdminEvent();
  const chosenKey = chosenEvent?.eventKey?.current || chosenEvent?.eventKey || "";
  // Nov 23 2026: Give a pass follows the chosen event too (it listed every event's passes).
  const otherEvent = isEventPassKey(chosenKey);
  // Dec 10 2026: on another event Give a pass makes one of that event's ticket types (not exhibitor passes yet).
  const eventMode = otherEvent && kindName === "issued";
  const typesApi = useApi(eventMode ? `/admin/ticket-types?eventKey=${encodeURIComponent(chosenKey)}` : null);
  const eventTypes = useMemo(() => eventPassTypes(typesApi.data?.ticketTypes), [typesApi.data]);
  // Does this server make event passes? Its preview of one says so (`warning`); an older server previews a 2026 pass,
  // and would quietly create one, so nothing is offered there. { key, ok } for the event it was asked about.
  const [support, setSupport] = useState({ key: "", ok: false });
  const probeSlug = eventTypes[0]?.slug || "";
  useEffect(() => {
    if (!eventMode || !probeSlug) return undefined;
    let live = true;
    api.post(`${BASE}/preview`, { name: "Jane Doe", ...eventPassBody(chosenKey, probeSlug) }).then(
      (r) => { if (live) setSupport({ key: chosenKey, ok: previewKnowsEventPass(r) }); },
      () => { if (live) setSupport({ key: chosenKey, ok: false }); },
    );
    return () => { live = false; };
  }, [BASE, eventMode, chosenKey, probeSlug]);
  const eventReady = eventMode && support.key === chosenKey && support.ok;
  const eventPass = eventReady ? { eventKey: chosenKey, eventName: chosenEvent?.name || "", types: eventTypes } : null;
  const canCreateHere = !otherEvent ? true : eventReady && eventTypes.length > 0;
  const typeOf = (r) => (r.eventPass ? eventTypes.find((t) => t.slug === r.ticketType) : null);
  const { data, error, loading, reload, setData } = useApi(chosenKey ? `${BASE}?event=${encodeURIComponent(chosenKey)}` : BASE);
  const tiersApi = useApi(`${BASE}/tiers`);
  const tiers = tiersApi.data?.tiers || [];
  const initialQ = useInitialQuery(); // a pass from the global search (?q=<ticket ID>)
  const [q, setQ] = useState(initialQ);
  const [editing, setEditing] = useState(null); // { row } or { row: null } for a new pass
  const [sending, setSending] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);

  const rows = useMemo(() => data?.rows || [], [data]);
  const needle = q.trim().toLowerCase();
  const shown = useMemo(() => (needle
    ? rows.filter((r) => [r.name, r.company, r.emailSentTo, r.ticketId, r.tierLabel, r.label, r.booth?.booth, r.booth?.zone, ...(r.emails || [])].some((v) => String(v || "").toLowerCase().includes(needle)))
    : rows), [rows, needle]);
  const counts = data?.counts || { passes: 0, sent: 0, ready: 0, rsvpd: 0 };
  // Create and send: management, and staff on Give a pass (one at a time; the server says so in canIssue).
  const canIssue = isManagement || !!data?.canIssue;

  const upsert = (row, isNew) => setData((d) => {
    if (!d) return d;
    // An edit's answer has no `personMedia` (People's view): show the pass's own mark until the list reloads.
    const list = isNew ? [row, ...(d.rows || [])] : (d.rows || []).map((r) => (r.id === row.id ? { ...r, ...row, personMedia: undefined } : r));
    return { ...d, rows: list };
  });
  const copyId = (text) => navigator.clipboard?.writeText(text).then(() => toast.success("Copied"), () => toast.error("Couldn't copy."));

  return (
    <>
      {eventMode && eventReady && (
        <Banner tone="info" className="mb-4" title={`Passes here are for ${chosenEvent.name}`}>
          Pick one of its ticket types: what the holder can do in the app follows the type. The pass email can't be sent for this event yet, so give the holder the ticket ID.
        </Banner>
      )}
      {eventMode && !eventReady && typesApi.data && !eventTypes.length && (
        <Banner tone="info" className="mb-4" title={`${chosenEvent.name} has no tickets on sale`}>
          A pass for this event is one of its ticket types. Add one in <Link to="/admin/content/tickets" className="font-semibold text-[#9D1D63] hover:underline">Tickets & prices</Link> first.
        </Banner>
      )}
      {eventMode && !eventReady && !(typesApi.data && !eventTypes.length) && (typesApi.error || support.key === chosenKey) && (
        <Banner tone="info" className="mb-4" title={`Passes for ${chosenEvent.name} aren't made here yet`}>
          Passes given here are TTFC 2026 passes so far, so this list shows only {chosenEvent.name}'s and new ones can't be made for it here yet.
        </Banner>
      )}
      {otherEvent && kindName === "exhibitor" && (
        <Banner tone="info" className="mb-4" title={`No exhibitor passes for ${chosenEvent.name} yet`}>
          Exhibitor passes are set up for TTFC 2026 only so far, so new ones can't be made for this event here. To see who exhibited before and invite them back, open <Link to="/admin/past-participants" className="font-semibold text-[#9D1D63] hover:underline">Past participants</Link>.
        </Banner>
      )}
      <PageHeader
        eyebrow="People & passes"
        title={kind.title}
        description={kind.description}
        actions={(
          <div className="flex flex-wrap gap-2">
            {kind.booth && <Button icon={BookOpen} onClick={() => setManualOpen(true)}>{isManagement ? "Edit manual" : "Manual"}</Button>}
            <Button icon={Mail} onClick={() => setEmailOpen(true)}>{isManagement ? "Edit email" : "Email wording"}</Button>
            {canIssue && canCreateHere && <Button variant="primary" icon={TicketPlus} disabled={!tiers.length} onClick={() => setEditing({ row: null })}>{kind.create}</Button>}
          </div>
        )}
      />

      {!isManagement && (canIssue ? (
        <Banner tone="info" className="mb-6" title="You can give one pass at a time">
          Create the pass, check the preview, then send it. Changing or deleting a pass and the email template are for management.
        </Banner>
      ) : (
        <Banner tone="info" className="mb-6" title="Issuing passes is for management">You can see the passes and preview their emails.</Banner>
      ))}

      {data && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatTile label="Passes issued" value={num(counts.passes)} icon={TicketPlus} tone="purple" />
          <StatTile label="Emailed" value={num(counts.sent)} icon={MailCheck} tone="good" />
          <StatTile label="Not emailed yet" value={num(counts.ready)} icon={Send} tone="orange" />
          <StatTile label="RSVP'd" value={num(counts.rsvpd)} icon={CalendarCheck} tone="good" />
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ttfc-dim" aria-hidden="true" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search name, company, email${kind.booth ? ", booth" : ""}, pass or ticket ID`} className="pl-9" aria-label={`Search ${kind.title.toLowerCase()}`} />
        </div>
        <p className="text-sm text-ttfc-muted">{loading ? "Loading…" : plural(shown.length, "pass", "passes")}</p>
      </div>

      {loading ? <LoadingState label="Loading passes…" /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : !rows.length ? (
        <EmptyState icon={TicketPlus} title={`No ${kind.who}es issued yet`}
          body={canIssue ? `Click ${kind.create} to create one.` : "A manager can issue passes here."}
          action={canIssue && canCreateHere && tiers.length > 0 && <Button variant="primary" icon={TicketPlus} onClick={() => setEditing({ row: null })}>{kind.create}</Button>} />
      ) : !shown.length ? (
        <EmptyState icon={Search} title="No passes match" body="Try another name, email or ticket ID." />
      ) : (
        <TableWrap>
          <thead><tr><th>Person</th><th>Pass</th><th>Ticket ID</th><th>Email</th><th>Status</th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const sub = [r.title, r.company].filter(Boolean).join(" · ");
              const booth = kind.booth ? boothText(r.booth) : "";
              return (
                <tr key={r.id}>
                  <td className="min-w-[220px] max-w-[300px]">
                    <span className="block truncate font-semibold">{r.name}</span>
                    {sub && <span className="block truncate text-xs text-ttfc-muted">{sub}</span>}
                    {booth && <span className="block truncate text-xs text-ttfc-dim">{booth}{r.booth?.passes ? ` · ${r.booth.passes} passes` : ""}</span>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button size="sm" icon={canIssue && !r.eventPass ? Send : Eye} onClick={() => setSending(r)}>{canIssue && !r.eventPass ? (r.sentCount ? "Preview & resend" : "Preview & send") : "Preview"}</Button>
                      {isManagement && (!r.eventPass || eventReady) && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing({ row: r })}>Edit</Button>}
                      {isManagement && !r.claimed && !r.checkedIn && (
                        <IconButton icon={Trash2} label={`Delete ${r.name}'s pass`} onClick={() => setDeleting(r)} className="h-8 w-8" />
                      )}
                    </div>
                  </td>
                  <td>
                    <span className="block font-semibold">{r.label || r.tierLabel}</span>
                    {r.label && <span className="block text-xs text-ttfc-muted">{r.tierLabel}</span>}
                    {typeOf(r) && <span className="block text-[11px] text-ttfc-dim">{accessSummary(typeOf(r))}</span>}
                    {(r.vip || passRowMedia(r)) && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {r.vip && <Badge tone="orange">VIP</Badge>}
                        {passRowMedia(r) && <MediaMark />}
                      </span>
                    )}
                    {!r.rsvp && <span className="block text-[11px] text-ttfc-dim">No RSVP button</span>}
                    {EXTRAS.filter((x) => typeof (r.extras ? r.extras[x.key]?.override : x.key === "cxo" ? r.cxoBreakfast : null) === "boolean").map((x) => {
                      const on = r.extras ? r.extras[x.key].override : r.cxoBreakfast;
                      return <span key={x.key} className="block text-[11px] text-ttfc-dim">{x.label}: {on ? "Yes" : "No"}</span>;
                    })}
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <span className="font-mono text-xs">{r.ticketId}</span>
                      <IconButton icon={Copy} label={`Copy ticket ID ${r.ticketId}`} onClick={() => copyId(r.ticketId)} className="h-7 w-7" />
                    </span>
                  </td>
                  <td className="max-w-[240px] text-xs text-ttfc-muted"><span className="block truncate" title={listText(r.emails)}>{listText(r.emails)}</span></td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      {r.status === "sent"
                        ? <span title={`Last sent ${when(r.emailSentAt)} to ${r.emailSentTo}`}><Badge tone="good" icon={MailCheck}>Sent {shortDay(r.emailSentAt)}{r.sentCount > 1 ? ` · ×${r.sentCount}` : ""}</Badge></span>
                        : r.eventPass ? <Badge>No email for this event yet</Badge>
                          : <Badge tone="purple" icon={Send}>{r.emailSentAt ? "Changed since sent" : "Not sent"}</Badge>}
                      {r.rsvpd && <Badge tone="good" icon={CalendarCheck}>RSVP'd {shortDay(r.rsvpd.at)}</Badge>}
                      <span className="text-[11px] text-ttfc-dim">Issued {shortDay(r.issuedAt)}{r.issuedBy ? ` by ${r.issuedBy}` : ""}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}

      {editing && tiers.length > 0 && (
        <PassDrawer kind={kind} row={editing.row} tiers={tiers} defaultTier={tiersApi.data?.defaultTier} defaultLabel={tiersApi.data?.defaultLabel || ""}
          markTiers={tiersApi.data?.markTiers || MARK_TIERS} eventPass={editing.row ? (editing.row.eventPass ? eventPass : null) : eventPass}
          emailFields={tiersApi.data || {}} onClose={() => setEditing(null)}
          onSaved={(row, isNew) => { upsert(row, isNew); if (isNew) setSending(row); reload(); }} />
      )}
      {sending && <SendDrawer kind={kind} row={sending} canSend={canIssue} onClose={() => setSending(null)} onSent={(row) => { upsert(row, false); reload(); }} />}
      {manualOpen && <ManualDrawer base={BASE} canEdit={isManagement} onClose={() => setManualOpen(false)} />}
      {emailOpen && (
        <PassTemplateDrawer base={BASE} title={kind.booth ? "Exhibitor pass email" : "Issued pass email"} canEdit={isManagement}
          onClose={() => setEmailOpen(false)} onSaved={tiersApi.reload} />
      )}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.name || ""}'s pass?`}
        body={`Ticket ${deleting?.ticketId || ""} stops working everywhere (apps, RSVP, Wallet, check-in). This can't be undone.`}
        confirmLabel="Delete pass"
        onConfirm={async () => {
          await api.del(`${BASE}/${encodeURIComponent(deleting.id)}`);
          setData((d) => (d ? { ...d, rows: (d.rows || []).filter((r) => r.id !== deleting.id) } : d));
          toast.success("Pass deleted");
        }}
      />
    </>
  );
}

export default function IssuedPasses() {
  return <PassesPage kindName="issued" />;
}

export function ExhibitorPasses() {
  return <PassesPage kindName="exhibitor" />;
}
