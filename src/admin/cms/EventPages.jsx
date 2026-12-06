import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarPlus, Eye, Lock, Plus, Send, Trash2, Upload, X } from "lucide-react";
import { useApi } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { useAdmin } from "../adminContext";
import {
  Badge, Banner, Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader,
  Select, Switch, Textarea,
} from "../ui";
import { ImagePicker } from "./CmsParts";
import { HelpLabel } from "../HelpButton";
import { useAdminEvent } from "../eventContext";
import useCmsStatus from "./useCmsStatus";
import { eventPath } from "../../lib/events";
import { PublishFlow, WorkflowBanner } from "./workflow";
import { changeState, stagingUrl } from "./workflowState";
import { ReadinessCard } from "./ReadinessCard";
import { useReadiness } from "./useReadiness";
import { useAutosave } from "./useAutosave";
import { AutosaveNote } from "./AutosaveNote";
import StandIns from "./StandIns";
import Fold from "./Fold";
import EventVideoField from "./EventVideoField";
import WhyComeEditor from "./WhyComeEditor";
import InvitedEditor from "./InvitedEditor";
import ExhibitSectionEditor from "./ExhibitSectionEditor";
import EventGalleryEditor from "./EventGalleryEditor";
import EventBrochureEditor from "./EventBrochureEditor";
import { builtInInvited, toRows } from "./invitedRows";

/* =========================================================
   Admin › Website content › Event pages (redesign step 1).
   Create an event, edit its public page as a draft, preview
   it on the real website, then publish (management).
   Backend: /api/cms/event (?drafts=1 list, PATCH ?draft=1,
   POST /:id/publish, DELETE /:id/draft). Visitors only ever
   see published content; drafts show in preview for staff.
========================================================= */

const TEXT_FIELDS = [
  "name", "city", "type", "year", "startDate", "endDate", "statusNote", "venueName", "venueAddress",
  "description", "whyEyebrow", "whyHeading", "whyBody", "whyMedia", "whyVideoUrl", "whyHeight", "whyFit", "whyFocusX", "whyFocusY", "heroVideoUrl", "heroShade", "heroMedia", "heroFocus", "heroHeight", "photoCredit", "theme", "tagline", "formatLine", "audience", "pageMode", "notifyHeading",
  "standInSpeakersHeading", "standInSpeakersText", "standInPartnersHeading", "standInPartnersText",
  "exhibitHeading", "exhibitText", "exhibitLink1Label", "exhibitLink1Url", "exhibitLink2Label", "exhibitLink2Url",
  "exhibitFloorNote", "exhibitFloorLinkLabel", "exhibitFloorLinkUrl",
  // Dec 6 2026: the gallery page and the event's brochure.
  "galleryCredit", "galleryShow", "brochurePdf", "brochureTitle", "brochurePages",
];
// The Exhibit section's switches (Dec 6 2026): unset = on.
const EXHIBIT_SWITCHES = ["exhibitShow", "exhibitLink2Show", "exhibitFloorLinkShow"];
// The stand-ins (StandIns.jsx): the event they come from ("" = Toronto 2026) and the ones picked.
// Numbers the form keeps as text ("" = unset).
const NUMBER_FIELDS = new Set(["heroFocus", "whyFocusX", "whyFocusY", "brochurePages"]);
const REF_FIELDS = ["standInSpeakersFrom", "standInPartnersFrom"];
const REFS_FIELDS = ["standInSpeakers", "standInPartners"];
const refId = (r) => (typeof r === "string" ? r : r?._ref || "");
const PAGE_MODES = [
  { value: "auto", label: "Automatic: coming-soon page until the event has its own sessions" },
  { value: "coming-soon", label: "Always the coming-soon page" },
  { value: "full", label: "Always the full page" },
];

function stateOf(ev) {
  return changeState(ev) || { tone: "good", label: "Live" };
}

function toForm(ev) {
  const f = {};
  for (const k of TEXT_FIELDS) f[k] = ev?.[k] ?? "";
  f.year = ev?.year ? String(ev.year) : "";
  f.pageMode = ev?.pageMode || "auto";
  f.showReport = ev?.showReport !== false;
  f.knownSoFar = (ev?.knownSoFar || []).map(({ label, value }) => ({ label, value }));
  f.comingNext = (ev?.comingNext || []).map(({ label, when, done }) => ({ label, when: when || "", done: !!done }));
  // "City photo" on the approved design: its own field, so the previous design's photo stays as it was.
  f.citySkyline = ev?.citySkyline?.asset?._ref || "";
  f.citySkylineUrl = ev?.citySkylineUrl || "";
  // "Why come" (Nov 25 2026): its photo / GIF and the video's first frame, and whether the video loops.
  f.whyImage = ev?.whyImage?.asset?._ref || "";
  f.whyImageUrl = ev?.whyImageUrl || "";
  f.whyPoster = ev?.whyPoster?.asset?._ref || "";
  f.whyPosterUrl = ev?.whyPosterUrl || "";
  f.whyLoop = ev?.whyLoop !== false;
  for (const k of REF_FIELDS) f[k] = refId(ev?.[k]);
  for (const k of REFS_FIELDS) f[k] = (ev?.[k] || []).map(refId).filter(Boolean);
  // Dec 1 2026: the Exhibit page's switch, and "Who's invited" (the website's built-in list until one is saved).
  f.exhibitOpen = ev?.exhibitOpen === true;
  for (const k of EXHIBIT_SWITCHES) f[k] = ev?.[k] !== false;
  // The gallery's photos with their preview addresses (the list query's galleryPhotoUrls, in the same order).
  f.galleryPhotos = (ev?.galleryPhotos || []).map((p, i) => ({ asset: p?.asset?._ref || "", url: (ev?.galleryPhotoUrls || [])[i] || "", tag: p?.tag || "", alt: p?.alt || "" })).filter((p) => p.asset);
  f.galleryCover = ev?.galleryCover?.asset?._ref || "";
  f.galleryCoverUrl = ev?.galleryCoverUrl || "";
  f.brochureCover = ev?.brochureCover?.asset?._ref || "";
  f.brochureCoverUrl = ev?.brochureCoverUrl || "";
  f.exhibitFloorImage = ev?.exhibitFloorImage?.asset?._ref || "";
  f.exhibitFloorImageUrl = ev?.exhibitFloorImageUrl || "";
  const own = Array.isArray(ev?.invited) && ev.invited.length;
  const built = own ? null : builtInInvited(ev);
  f.invited = own ? toRows(ev.invited) : built ? built.invited : [];
  f.invitedNote = own ? ev?.invitedNote || "" : built ? built.invitedNote : ev?.invitedNote || "";
  return f;
}

/** Only what changed, in the shape the backend takes ("" clears a field). */
function diff(form, base) {
  const out = {};
  for (const k of TEXT_FIELDS) if (String(form[k] ?? "") !== String(base[k] ?? "")) out[k] = k === "year" ? Number(form[k]) || "" : NUMBER_FIELDS.has(k) ? (form[k] === "" ? "" : Number(form[k])) : form[k];
  if (form.showReport !== base.showReport) out.showReport = form.showReport;
  if (JSON.stringify(form.knownSoFar) !== JSON.stringify(base.knownSoFar)) out.knownSoFar = form.knownSoFar;
  if (JSON.stringify(form.comingNext) !== JSON.stringify(base.comingNext)) out.comingNext = form.comingNext;
  if (form.citySkyline !== base.citySkyline) out.citySkyline = form.citySkyline || "";
  if (form.whyImage !== base.whyImage) out.whyImage = form.whyImage || "";
  if (form.whyPoster !== base.whyPoster) out.whyPoster = form.whyPoster || "";
  if (form.whyLoop !== base.whyLoop) out.whyLoop = form.whyLoop;
  for (const k of REF_FIELDS) if (form[k] !== base[k]) out[k] = form[k] || "";
  for (const k of REFS_FIELDS) if (JSON.stringify(form[k]) !== JSON.stringify(base[k])) out[k] = form[k];
  if (form.exhibitOpen !== base.exhibitOpen) out.exhibitOpen = form.exhibitOpen;
  for (const k of EXHIBIT_SWITCHES) if (form[k] !== base[k]) out[k] = form[k];
  if (form.exhibitFloorImage !== base.exhibitFloorImage) out.exhibitFloorImage = form.exhibitFloorImage || "";
  const shot = (list) => JSON.stringify((list || []).map(({ asset, tag, alt }) => ({ asset, tag, alt })));
  if (shot(form.galleryPhotos) !== shot(base.galleryPhotos)) out.galleryPhotos = form.galleryPhotos.length ? form.galleryPhotos.map(({ asset, tag, alt }) => ({ asset, tag, alt })) : "";
  if (form.galleryCover !== base.galleryCover) out.galleryCover = form.galleryCover || "";
  if (form.brochureCover !== base.brochureCover) out.brochureCover = form.brochureCover || "";
  // The list and its note go together, so a first edit saves the whole built-in list it started from.
  if (JSON.stringify(form.invited) !== JSON.stringify(base.invited) || form.invitedNote !== base.invitedNote) {
    out.invited = form.invited;
    out.invitedNote = form.invitedNote.trim();
  }
  return out;
}

function NewEvent({ onCreated, onCancel }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", city: "", type: "briefing", year: String(new Date().getFullYear() + 1) });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const autoName = `${f.city.trim() || "City"} ${f.type === "main-event" ? "Main Event" : "Briefing"} ${f.year}`;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await api.post("/cms/event", { ...f, name: f.name.trim() || autoName, year: Number(f.year), pageMode: "auto" });
      toast.success("Event created. It isn't on any website until it's sent to staging and published.");
      onCreated(created);
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Card className="mb-6 max-w-3xl">
      <form onSubmit={submit} className="grid gap-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">New event</h2>
          <button type="button" onClick={onCancel} className="ml-auto text-ttfc-muted hover:text-ttfc-text" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City" required><Input value={f.city} onChange={set("city")} placeholder="e.g. Halifax" required /></Field>
          <Field label="Type">
            <Select value={f.type} onChange={set("type")}>
              <option value="briefing">Briefing (one day)</option>
              <option value="main-event">Main Event</option>
            </Select>
          </Field>
          <Field label="Year" required><Input type="number" min="2026" max="2100" value={f.year} onChange={set("year")} required /></Field>
        </div>
        <Field label="Event name" hint={`Leave blank for “${autoName}”.`}><Input value={f.name} onChange={set("name")} placeholder={autoName} /></Field>
        <p className="text-sm text-ttfc-muted">Its address will be {`/${f.city.trim().toLowerCase().replace(/\s+/g, "-") || "city"}/${f.year}/${f.type}`}. You can fill in everything else next.</p>
        <div className="flex gap-2"><Button type="submit" variant="primary" disabled={busy || !f.city.trim()} icon={CalendarPlus}>{busy ? "Creating…" : "Create draft event"}</Button></div>
      </form>
    </Card>
  );
}

function Rows({ label, hint, rows, onChange, kind }) {
  const blank = kind === "facts" ? { label: "", value: "" } : { label: "", when: "", done: false };
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 w-full"><HelpLabel label={label} as="span">{label}</HelpLabel></legend>
      {hint && <p className="text-xs text-ttfc-muted">{hint}</p>}
      {rows.map((r, i) => (
        <div key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
          <Input aria-label={kind === "facts" ? "Label" : "Step"} value={r.label} onChange={(e) => set(i, "label", e.target.value)} placeholder={kind === "facts" ? "Date" : "Speakers announced"} />
          {kind === "facts"
            ? <Input aria-label="Value" value={r.value} onChange={(e) => set(i, "value", e.target.value)} placeholder="June 2027" />
            : (
              <div className="flex items-center gap-3">
                <Input aria-label="When" value={r.when} onChange={(e) => set(i, "when", e.target.value)} placeholder="March 2027" />
                <label className="flex items-center gap-1.5 whitespace-nowrap text-sm"><input type="checkbox" checked={r.done} onChange={(e) => set(i, "done", e.target.checked)} /> Done</label>
              </div>
            )}
          <button type="button" className="justify-self-end p-2 text-ttfc-muted hover:text-ttfc-pink" aria-label="Remove row" onClick={() => onChange(rows.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
        </div>
      ))}
      {rows.length < 8 && <Button type="button" variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...rows, blank])}>Add a row</Button>}
    </fieldset>
  );
}

function Editor({ ev, events, readOnly, onSaved, onGone }) {
  const toast = useToast();
  const { isManagement } = useAdmin();
  const base = useMemo(() => toForm(ev), [ev]);
  const [form, setForm] = useState(base);
  const [busy, setBusy] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  // After a save the page reloads from what was saved; edits typed while it was saving are kept.
  // Send to staging and Publish reload it twice (the save, then the send), so the form as it was sent is
  // kept until the whole step is over, or typing during the second half would be lost.
  const sentRef = useRef(null);
  const busyRef = useRef(false);
  useEffect(() => {
    const sent = sentRef.current;
    setForm((f) => (sent && f !== sent ? { ...base, ...diff(f, sent) } : base));
    if (!busyRef.current) sentRef.current = null;
    setConfirmDelete("");
  }, [base]);
  const changes = diff(form, base);
  const dirty = Object.keys(changes).length > 0;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const path = eventPath({ city: form.city || ev.city, year: form.year || ev.year, type: form.type || ev.type });

  const saveDraft = async () => {
    if (!dirty) return ev;
    sentRef.current = form;
    const saved = await api.patch(`/cms/event/${ev._id}?draft=1`, changes);
    onSaved({ ...ev, ...saved, citySkylineUrl: form.citySkylineUrl, whyImageUrl: form.whyImageUrl, whyPosterUrl: form.whyPosterUrl, exhibitFloorImageUrl: form.exhibitFloorImageUrl, galleryCoverUrl: form.galleryCoverUrl, brochureCoverUrl: form.brochureCoverUrl, galleryPhotoUrls: form.galleryPhotos.map((p) => p.url), _id: ev._id, hasDraft: true });
    return saved;
  };
  const run = (name, fn) => async () => {
    setBusy(name);
    busyRef.current = true;
    try { await fn(); } catch (err) { toast.error(err); } finally { busyRef.current = false; setBusy(""); }
  };
  const onSave = run("save", async () => { await saveDraft(); auto.markSaved(); toast.success("Saved. Send it to staging when it's ready."); });
  // 30 seconds after the last change (or on leaving the page), save as a draft without asking.
  const auto = useAutosave({
    value: form,
    enabled: !readOnly,
    save: async () => {
      if (!dirty) return false;
      if (busy) return "Waiting for the current save to finish.";
      await saveDraft();
      return true;
    },
  });
  const onStage = run("stage", async () => {
    sentRef.current = form;
    await saveDraft();
    auto.markSaved();
    const out = await api.post(`/cms/event/${ev._id}/stage`);
    onSaved({ ...ev, ...out, citySkylineUrl: form.citySkylineUrl, whyImageUrl: form.whyImageUrl, whyPosterUrl: form.whyPosterUrl, exhibitFloorImageUrl: form.exhibitFloorImageUrl, galleryCoverUrl: form.galleryCoverUrl, brochureCoverUrl: form.brochureCoverUrl, galleryPhotoUrls: form.galleryPhotos.map((p) => p.url), _id: ev._id });
    toast.success("On staging. Open it on staging to check it.");
  });
  const onOpenStaging = () => window.open(stagingUrl(path), "_blank", "noopener");
  const onPublish = run("publish", async () => {
    sentRef.current = form;
    const out = await api.post(`/cms/event/${ev._id}/publish`);
    onSaved({ ...ev, ...out, citySkylineUrl: form.citySkylineUrl, whyImageUrl: form.whyImageUrl, whyPosterUrl: form.whyPosterUrl, exhibitFloorImageUrl: form.exhibitFloorImageUrl, galleryCoverUrl: form.galleryCoverUrl, brochureCoverUrl: form.brochureCoverUrl, galleryPhotoUrls: form.galleryPhotos.map((p) => p.url), _id: ev._id });
    toast.success("Published. The page is live on the website within about a minute.");
  });
  const onDiscard = (which) => run("discard", async () => {
    const out = await api.del(`/cms/event/${ev._id}/draft?which=${which}`);
    if (out.deleted) { toast.success("Event deleted: it was never on the website."); onGone(ev._id); return; }
    toast.success(which === "unsent" ? "Saved changes thrown away." : "Taken off staging.");
    onSaved(null);
  })();
  const onDelete = run("delete", async () => {
    await api.del(`/cms/event/${ev._id}`);
    toast.success("Event deleted from the website.");
    onGone(ev._id);
  });

  const st = stateOf(ev);
  const disabled = readOnly || !!busy;
  // Photo or video at the top (unset: the video when there is one, as the website does).
  const heroShows = form.heroMedia === "photo" || form.heroMedia === "video" ? form.heroMedia : (form.heroVideoUrl ? "video" : "photo");
  // Publish to live turns on when the page has its required content; until then, staging and review only.
  const ready = useReadiness(ev, form, dirty);
  const publishBlocked = ready.loading || !ready.ready;
  const publishWhy = ready.loading ? "Checking what this page still needs…"
    : !ready.ready ? `Not ready yet: ${ready.items.filter((i) => i.required && !i.ok).map((i) => i.label).join(", ")}.` : undefined;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Event page"
        status={<>
          <Badge tone={st.tone}>{st.label}</Badge>
          {dirty && <Badge tone="warn">Not saved</Badge>}
        </>}
        description={`${form.name || ev.name} · ${path}`}
        actions={(
          <PublishFlow dirty={dirty} hasDraft={!!ev.hasDraft} staged={!!ev.staged} busy={busy || ""} disabled={readOnly} onOpenStaging={onOpenStaging}
            onSave={onSave} onStage={onStage} onPublish={onPublish} publishBlocked={publishBlocked} publishWhy={publishWhy}>
            <AutosaveNote auto={auto} className="self-center" />
          </PublishFlow>
        )}
      />
      <ReadinessCard r={ready} />

      <Card className="grid gap-4">
        <h3 className="font-semibold">Basics</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Event name" required><Input value={form.name} onChange={set("name")} disabled={readOnly} /></Field>
          <Field label="City" required hint="Changing it changes the page's address."><Input value={form.city} onChange={set("city")} disabled={readOnly} /></Field>
          <Field label="Type">
            <Select value={form.type} onChange={set("type")} disabled={readOnly}>
              <option value="briefing">Briefing</option><option value="main-event">Main Event</option>
            </Select>
          </Field>
          <Field label="Year" required><Input type="number" value={form.year} onChange={set("year")} disabled={readOnly} /></Field>
          <Field label="First day" hint="Leave empty until the date is fixed."><Input type="date" value={form.startDate} onChange={set("startDate")} disabled={readOnly} /></Field>
          <Field label="Last day" hint="Same as the first day for a one-day event, or empty."><Input type="date" value={form.endDate} onChange={set("endDate")} disabled={readOnly} /></Field>
          <Field label="Date line while the day isn't fixed" hint="e.g. “February 2027 · One day”. Also orders the events."><Input value={form.statusNote} onChange={set("statusNote")} disabled={readOnly} /></Field>
          <Field label="Venue"><Input value={form.venueName} onChange={set("venueName")} placeholder="Leave empty: “venue to be announced”" disabled={readOnly} /></Field>
          <Field label="Venue address" className="sm:col-span-2"><Input value={form.venueAddress} onChange={set("venueAddress")} disabled={readOnly} /></Field>
        </div>
      </Card>

      <Card className="grid gap-4">
        <h3 className="font-semibold">Top of the page</h3>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-5">
          {/* Nov 26 2026 (the owner: "I should be able to choose whether I want a photo or a video and then upload it
              from there", and "I cannot remove the photo"). Choose first; the uploader for that choice follows. */}
          <div className="grid gap-1.5">
            <span id="hero-media-label" className="text-sm font-semibold">Show at the top of the page</span>
            <div role="radiogroup" aria-labelledby="hero-media-label" className="inline-grid w-full max-w-xs grid-cols-2 gap-1 rounded-[10px] bg-[#EEECF5] p-1">
              {[["photo", "Photo"], ["video", "Video"]].map(([key, label]) => (
                <button key={key} type="button" role="radio" aria-checked={heroShows === key} disabled={readOnly}
                  onClick={() => setForm((f) => ({ ...f, heroMedia: key }))}
                  className={`rounded-lg px-3.5 py-2 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-[#D6308C] ${heroShows === key ? "bg-white text-[#151035] shadow-sm" : "text-[#4A4566] hover:bg-white/70"}`}>
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-ttfc-dim">
              {heroShows === "video"
                ? "A silent video plays at the top, on phones and computers. Upload it below. The photo under it shows while the video loads, and for visitors who have data saver or reduced motion on."
                : "A photo fills the top of the page. Upload it below. A video you uploaded earlier stays saved; pick Video to show it again."}
            </p>
          </div>
          <div className="grid gap-2">
            <ImagePicker
              label={heroShows === "video" ? "Photo shown while the video loads" : "Photo"}
              aspect="aspect-[16/9]"
              url={form.citySkylineUrl}
              disabled={readOnly}
              onUploaded={({ assetId, url, preview }) => setForm((f) => ({ ...f, citySkyline: assetId, citySkylineUrl: url || preview }))}
            />
            {form.citySkylineUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => setForm((f) => ({ ...f, citySkyline: "", citySkylineUrl: "" }))}>Remove photo</Button>
                <span className="text-xs text-ttfc-dim">Without a photo the page uses the design&apos;s own picture for this city, and the event can&apos;t be published until one is added.</span>
              </div>
            )}
          </div>
          <EventVideoField key={heroShows} videoOff={heroShows !== "video"} url={form.heroVideoUrl} posterUrl={form.citySkylineUrl} disabled={readOnly} canUpload={isManagement && !readOnly}
            onChange={(v) => setForm((f) => ({ ...f, heroVideoUrl: v }))}
            shade={form.heroShade} onShadeChange={(v) => setForm((f) => ({ ...f, heroShade: v }))}
            media={heroShows}
            focus={form.heroFocus} onFocusChange={(v) => setForm((f) => ({ ...f, heroFocus: v }))}
            height={form.heroHeight} onHeightChange={(v) => setForm((f) => ({ ...f, heroHeight: v }))} />
          </div>
          <div className="grid content-start gap-4">
            <Field label="Photo credit" hint="Shown on the photo. Required for Creative Commons photos."><Input value={form.photoCredit} onChange={set("photoCredit")} placeholder="e.g. Photo: Kyle Pearce, CC BY-SA 2.0" disabled={readOnly} /></Field>
            <Field label="Theme"><Input value={form.theme} onChange={set("theme")} placeholder="e.g. Energy & Critical Infrastructure" disabled={readOnly} /></Field>
            <Field label="One line under the name"><Input value={form.tagline} onChange={set("tagline")} disabled={readOnly} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Format"><Input value={form.formatLine} onChange={set("formatLine")} placeholder="e.g. One day · 8 sessions" disabled={readOnly} /></Field>
              <Field label="Who's in the room"><Input value={form.audience} onChange={set("audience")} placeholder="e.g. 150 senior delegates" disabled={readOnly} /></Field>
            </div>
          </div>
        </div>
        <Field label="About this event" hint="Paragraphs separated by a blank line. The first one is also the coming-soon page's introduction.">
          <Textarea rows={7} value={form.description} onChange={set("description")} disabled={readOnly} />
        </Field>
      </Card>

      {/* The rest opens when it's needed (Nov 26 2026): the two cards above are what most edits touch. */}
      <Fold title="Why come" summary="The section after the top of the page: a few lines on why to attend, beside a photo, GIF or video.">
        <WhyComeEditor form={form} setForm={setForm} cityName={form.city} cityId="" disabled={readOnly} canUploadVideo={isManagement && !readOnly} />
      </Fold>

      <Fold title="Which page shows" summary={`Now: ${(PAGE_MODES.find((m) => m.value === form.pageMode) || PAGE_MODES[0]).label}. The coming-soon page's facts, next steps and notify-me form.`}>
      <Card className="grid gap-5">
        <h3 className="font-semibold">Which page shows</h3>
        <Field label="Page version">
          <Select value={form.pageMode} onChange={set("pageMode")} disabled={readOnly}>
            {PAGE_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </Select>
        </Field>
        <Rows kind="facts" label="Coming-soon page: What we know so far" hint="Leave empty to show date, venue, format and theme from above." rows={form.knownSoFar} onChange={(v) => setForm((f) => ({ ...f, knownSoFar: v }))} />
        <Rows kind="steps" label="Coming-soon page: Coming next" hint="Tick Done as each step happens. Leave empty for the standard three steps." rows={form.comingNext} onChange={(v) => setForm((f) => ({ ...f, comingNext: v }))} />
        <Field label="Heading on the notify-me form"><Input value={form.notifyHeading} onChange={set("notifyHeading")} placeholder={`Hear first about ${form.name || "this event"}`} disabled={readOnly} /></Field>
        <Switch label="Show the Toronto 2026 post-show report card" checked={form.showReport} onChange={(v) => setForm((f) => ({ ...f, showReport: v }))} disabled={readOnly} />
        <p className="text-sm text-ttfc-muted">Sessions and speakers appear on the full page when they're tied to this event in the Agenda and Speakers tabs. Tickets come from the Tickets tab.</p>
      </Card>
      </Fold>

      <Fold title="Who's invited" summary={form.invited.length ? `${form.invited.length} groups, ${form.invited.reduce((n, g) => n + g.cats.reduce((m, c) => m + c.orgs.length, 0), 0)} organisations. Shown while the event has no partners of its own.` : "None. Add organisations to show a Who's invited section while the event has no partners of its own."}>
      <Card>
        <InvitedEditor form={form} setForm={setForm} disabled={readOnly} />
      </Card>
      </Fold>

      <Fold title="Exhibit page" summary={form.exhibitOpen ? "Ready: it shows the booth packages and floor plan." : "Coming soon: it says booth packages will be published there."}>
      <Card className="grid gap-3">
        <Switch label="The Exhibit page is ready" checked={form.exhibitOpen} onChange={(v) => setForm((f) => ({ ...f, exhibitOpen: v }))} disabled={readOnly} />
        <p className="text-sm text-ttfc-muted">Off: the event's Exhibit page says “Coming soon” and asks companies to email sales. On: it shows the booth packages, prices and floor plan. Their wording is changed in Website text & media.</p>
      </Card>
      </Fold>

      <Fold title="Gallery" summary={form.galleryPhotos.length ? `${form.galleryPhotos.length} photos. ${form.galleryShow === "off" ? "Hidden." : form.galleryShow === "on" ? "Shown now." : "Shows once the event has started."}` : "No photos yet: the event has no gallery page."}>
      <Card>
        <EventGalleryEditor form={form} setForm={setForm} disabled={readOnly} />
      </Card>
      </Fold>

      <Fold title="Brochure" summary={form.brochurePdf ? "Uploaded: the event page shows the Brochure section." : "None: the event page has no Brochure section."}>
      <Card>
        <EventBrochureEditor form={form} setForm={setForm} eventName={form.name} disabled={readOnly} canUpload={isManagement && !readOnly} />
      </Card>
      </Fold>

      <Fold title="Exhibit section" summary={!form.exhibitShow ? "Off: the event page has no Exhibit section." : "On: the event page shows the Exhibit section. Change any of its words, links or the floor plan."}>
      <Card>
        <ExhibitSectionEditor form={form} setForm={setForm} cityName={form.city} disabled={readOnly} />
      </Card>
      </Fold>

      <Fold title="While speakers and partners are being confirmed"
        summary={`Who the page shows until this event has its own. ${form.standInSpeakers.length ? `${form.standInSpeakers.length} speakers picked` : "Speakers: featured first"} · ${form.standInPartners.length ? `${form.standInPartners.length} partners picked` : "partners: in their order"}.`}>
        <StandIns form={form} setForm={setForm} events={events} current={ev} disabled={readOnly} />
      </Fold>

      <Card className="flex flex-wrap items-center gap-3">
        {ev.hasDraft && (
          <Button variant="secondary" onClick={() => onDiscard("unsent")} disabled={disabled}>
            {ev.unpublished && !ev.staged ? "Delete this new event" : "Throw away saved changes"}
          </Button>
        )}
        {ev.staged && (
          <Button variant="secondary" onClick={() => onDiscard("staged")} disabled={disabled}>Take off staging</Button>
        )}
        {isManagement && !ev.unpublished && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Input aria-label="Type the event name to delete it" className="w-64" placeholder="Type the event name to delete" value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} disabled={readOnly} />
            <Button variant="danger" icon={Trash2} onClick={onDelete} disabled={disabled || confirmDelete.trim() !== String(ev.name || "").trim()}>Delete event</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function EventPages() {
  const { configured } = useCmsStatus();
  const readOnly = configured === false;
  const { data, error, loading, reload, setData } = useApi("/cms/event?drafts=1");
  // From the global search or a link: ?edit=<event id> opens that event.
  // ?edit=<id> (search, links) wins; otherwise the event chosen in the top bar. Picking one here chooses it there too.
  const { current: chosenEvent, setCurrent: chooseEvent, refresh: refreshEvents } = useAdminEvent();
  const [fromUrl] = useState(() => new URLSearchParams(window.location.search).get("edit") || "");
  const [picked, setPicked] = useState("");
  const selected = picked || fromUrl || chosenEvent?._id || "";
  const setSelected = (id) => { setPicked(id); if (id) chooseEvent(id); };
  // "+ New event" in the switcher opens the new-event form (?new=1).
  const [creating, setCreating] = useState(() => new URLSearchParams(window.location.search).get("new") === "1");
  const events = useMemo(() => (data || []).filter((e) => e && e.name), [data]);
  const current = events.find((e) => e._id === selected) || null;

  return (
    <>
      {/* The approved design (board 17): the event is the one chosen in the top bar; no list here. */}
      {(!current || creating) && (
        <PageHeader
          title="Event page"
          description="This event's page on the website. Choose the event in the top bar, or start a new one."
          actions={<Button variant="primary" icon={Plus} onClick={() => setCreating(true)} disabled={readOnly}>New event</Button>}
        />
      )}
      {readOnly && <Banner tone="warn" icon={Lock} className="mb-4" title="Read-only for now">Editing needs SANITY_WRITE_TOKEN on the server.</Banner>}
      {creating && (
        <NewEvent
          onCancel={() => setCreating(false)}
          onCreated={(ev) => { setCreating(false); setData((d) => [...(d || []), ev]); setSelected(ev._id); refreshEvents(); }}
        />
      )}
      {loading ? <LoadingState /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : !events.length ? (
        <EmptyState title="No events yet" body="Create the first event with New event." />
      ) : current && !creating ? (
        <Editor
          key={current._id}
          ev={current}
          events={events}
          readOnly={readOnly}
          onSaved={(next) => (next ? setData((d) => d.map((e) => (e._id === next._id ? { ...e, ...next } : e))) : reload())}
          onGone={(id) => { setData((d) => d.filter((e) => e._id !== id)); setSelected(""); refreshEvents(); }}
        />
      ) : !creating && (
        <EmptyState title="Choose an event" body="Pick the event in the top bar, or create a new one." />
      )}
    </>
  );
}
