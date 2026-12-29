import { useMemo, useState } from "react";
import { BadgeDollarSign, Plus, Trash2 } from "lucide-react";
import { useApi } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Button, ConfirmDialog, Drawer, Field, Input, PageHeader, Select, Switch, TableWrap, Tabs, Textarea } from "../ui";
import { ListState, SSPage, StartupPicker } from "./SSParts";
import { useSS } from "./ssContext";
import { useTaxonomy } from "./ssHooks";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { APPLIES_TO, PLACEMENT_STATUSES, PRICE_UNITS, cellIdOf, fillSponsor, fromLocalInput, keyLabel, labelIn, money, parseCellId, shortDate, toDateInput } from "./ssFormat";

/* =========================================================
   StartupStory › Placements: what is featured, sponsored or presented
   on startupstory.ca, and when. A placement is one booking of a type
   (Featured profile, Sponsored story, Hub sponsor, Home page slot,
   Newsletter sponsor…) on one target (a story, a startup, a 5x5 hub,
   the home page, a newsletter, a city), with dates, the sponsor and
   the lead it came from. The site shows the type's label on it
   ("Sponsored", "Presented by {sponsor}") while it is live.
   Editors and admins book; admins set up the types and delete. The
   server checks the type fits the target and each type's limit per
   target. Writers see bookings without prices.
========================================================= */

const STATUS_TONE = { scheduled: "purple", "awaiting-payment": "warn", live: "good", ended: "neutral", cancelled: "neutral" };
const s = (v) => (v === null || v === undefined ? "" : String(v));
const TARGET_HINT = {
  story: "The story's address, e.g. acme-raises-5m.",
  homepage: "The home page slot, e.g. rail-1 or lead.",
  newsletter: "The send date of The Daily Story.",
  city: "The city's address, e.g. toronto-on.",
};

function TargetInput({ targetType, value, onChange, disabled, id }) {
  const tax = useTaxonomy();
  if (targetType === "hub") {
    const cell = parseCellId(value, tax) || { pillar: "", sector: "" };
    return (
      <div className="grid grid-cols-2 gap-2">
        <Select id={id} aria-label="Pillar" value={cell.pillar} disabled={disabled} onChange={(e) => onChange(cellIdOf(e.target.value, cell.sector || tax.sectors[0]?.key))}>
          <option value="">Pillar</option>{tax.pillars.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </Select>
        <Select aria-label="Sector" value={cell.sector} disabled={disabled} onChange={(e) => onChange(cellIdOf(cell.pillar || tax.pillars[0]?.key, e.target.value))}>
          <option value="">Sector</option>{tax.sectors.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </Select>
      </div>
    );
  }
  if (targetType === "startup") return <StartupPicker id={id} valueKey="slug" value={value} label={value} disabled={disabled} onChange={(v) => onChange(v || "")} />;
  if (targetType === "newsletter") return <Input id={id} type="date" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  return <Input id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value.trim())} />;
}

function Booking({ record, types, leads, onClose, onSaved }) {
  const ss = useSS();
  const toast = useToast();
  const canBook = ss.can("placements.book");
  const active = types.filter((t) => t.active !== false || t.key === record?.typeKey);
  const [form, setForm] = useState(() => ({
    typeKey: s(record?.typeKey || active[0]?.key), targetId: s(record?.targetId), sponsorName: s(record?.sponsorName),
    sponsorStartupId: s(record?.sponsorStartupId), sponsorStartupName: s(record?.sponsorStartup?.name), startsAt: toDateInput(record?.startsAt), endsAt: toDateInput(record?.endsAt),
    leadId: s(record?.leadId), status: record?.status || "scheduled", notes: s(record?.notes),
  }));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const type = types.find((t) => t.key === form.typeKey);
  const targetType = type?.appliesTo || record?.targetType || "";
  const isNew = !record;
  const save = async () => {
    setBusy(true);
    try {
      const body = {
        typeKey: form.typeKey, targetType, targetId: form.targetId, sponsorName: form.sponsorName.trim() || null, sponsorStartupId: form.sponsorStartupId || null,
        startsAt: fromLocalInput(form.startsAt) || null, endsAt: fromLocalInput(form.endsAt) || null, leadId: form.leadId || null, status: form.status, notes: form.notes.trim() || null,
      };
      if (isNew) await ssApi.createPlacement(body); else await ssApi.updatePlacement(idOf(record), body);
      toast.success(isNew ? "Placement booked." : "Saved.");
      onSaved();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const needsSponsor = /\{sponsor\}/.test(type?.labelEn || "");
  return (
    <Drawer open onClose={onClose} title={isNew ? "Book a placement" : `${type?.name || form.typeKey}: ${form.targetId}`}
      description={type ? `Shows “${fillSponsor(type.labelEn, form.sponsorName)}” / “${fillSponsor(type.labelFr, form.sponsorName)}” while live.` : undefined}
      footer={canBook ? <>
        <Button variant="primary" loading={busy} disabled={!form.typeKey || !form.targetId || (needsSponsor && !form.sponsorName.trim())} onClick={save}>{isNew ? "Book" : "Save"}</Button>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        {!isNew && ss.can("delete") && <Button variant="ghost" icon={Trash2} className="ml-auto" onClick={() => setConfirm(true)}>Delete</Button>}
      </> : <span className="text-xs text-ttfc-muted">Editors and admins book placements.</span>}>
      <div className="flex flex-col gap-4">
        <Field label="Type" required>
          {(id) => (
            <Select id={id} value={form.typeKey} disabled={!canBook || !isNew} onChange={(e) => set({ typeKey: e.target.value, targetId: "" })}>
              {!active.length && <option value="">No placement types yet</option>}
              {active.map((t) => <option key={t.key} value={t.key}>{t.name}{ss.can("placements.revenue") && t.priceCad ? ` (${money(t.priceCad)} ${labelIn(PRICE_UNITS, t.priceUnit)})` : ""}</option>)}
            </Select>
          )}
        </Field>
        <Field label={`On ${labelIn(APPLIES_TO, targetType).toLowerCase() || "…"}`} required hint={TARGET_HINT[targetType]}>
          {(id) => <TargetInput id={id} targetType={targetType} value={form.targetId} disabled={!canBook} onChange={(targetId) => set({ targetId })} />}
        </Field>
        <Field label="Sponsor" required={needsSponsor} hint={needsSponsor ? "Its name goes in the label." : "Who paid, for the record."}>
          {(id) => <Input id={id} value={form.sponsorName} disabled={!canBook} onChange={(e) => set({ sponsorName: e.target.value })} />}
        </Field>
        <Field label="Sponsor is a startup in the directory (optional)">
          {(id) => <StartupPicker id={id} value={form.sponsorStartupId} label={form.sponsorStartupName || form.sponsorStartupId} disabled={!canBook} onChange={(v, st) => set({ sponsorStartupId: v, sponsorStartupName: st?.name || "" })} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts">{(id) => <Input id={id} type="date" value={form.startsAt} disabled={!canBook} onChange={(e) => set({ startsAt: e.target.value })} />}</Field>
          <Field label="Ends">{(id) => <Input id={id} type="date" value={form.endsAt} disabled={!canBook} onChange={(e) => set({ endsAt: e.target.value })} />}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" hint={type?.requiresPayment ? "This type is shown only once it is paid." : undefined}>
            {(id) => <Select id={id} value={form.status} disabled={!canBook} onChange={(e) => set({ status: e.target.value })}>{PLACEMENT_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}
          </Field>
          <Field label="From lead">
            {(id) => (
              <Select id={id} value={form.leadId} disabled={!canBook} onChange={(e) => set({ leadId: e.target.value })}>
                <option value="">None</option>
                {leads.map((l) => <option key={idOf(l)} value={idOf(l)}>{[l.name || l.email, l.company].filter(Boolean).join(", ")}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Notes">{(id) => <Textarea id={id} rows={3} value={form.notes} disabled={!canBook} onChange={(e) => set({ notes: e.target.value })} />}</Field>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} confirmLabel="Delete placement" title="Delete this placement?" body="Its label comes off the site straight away. This can't be undone. To stop it but keep the record, set it to Cancelled."
        onConfirm={async () => { await ssApi.deletePlacement(idOf(record)); toast.success("Deleted."); onSaved(); }} />
    </Drawer>
  );
}

const TYPE_EMPTY = { key: "", name: "", appliesTo: "story", labelEn: "", labelFr: "", maxPerTarget: "", rankBoost: "", offeringKey: "", priceCad: "", priceUnit: "once", requiresPayment: false, active: true };

function TypeForm({ record, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({ ...TYPE_EMPTY, ...Object.fromEntries(Object.entries(record || {}).filter(([k]) => k in TYPE_EMPTY).map(([k, v]) => [k, typeof TYPE_EMPTY[k] === "boolean" ? !!v : s(v)])) }));
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isNew = !record;
  const n = (v) => (String(v).trim() === "" ? null : Number(v));
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...form, name: form.name.trim(), labelEn: form.labelEn.trim(), labelFr: form.labelFr.trim(), offeringKey: form.offeringKey.trim() || null,
        maxPerTarget: n(form.maxPerTarget), rankBoost: n(form.rankBoost), priceCad: n(form.priceCad) };
      if (isNew) await ssApi.createPlacementType(body);
      else { const { key, ...rest } = body; await ssApi.updatePlacementType(record.key || key, rest); }
      toast.success("Saved.");
      onSaved();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Drawer open onClose={onClose} title={isNew ? "Add a placement type" : form.name}
      description="What can be sold, where it shows, and its label on the site in English and French. {sponsor} in a label becomes the sponsor's name."
      footer={<><Button variant="primary" loading={busy} disabled={!form.key.trim() || !form.name.trim() || !form.labelEn.trim()} onClick={save}>{isNew ? "Add type" : "Save"}</Button><Button onClick={onClose} disabled={busy}>Cancel</Button></>}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Key" required hint="Small letters and dashes. Fixed once made.">{(id) => <Input id={id} value={form.key} disabled={!isNew} onChange={(e) => set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} />}</Field>
          <Field label="Name" required>{(id) => <Input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
        </div>
        <Field label="Shown on">{(id) => <Select id={id} value={form.appliesTo} onChange={(e) => set({ appliesTo: e.target.value })}>{APPLIES_TO.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Label in English" required>{(id) => <Input id={id} value={form.labelEn} placeholder="Presented by {sponsor}" onChange={(e) => set({ labelEn: e.target.value })} />}</Field>
          <Field label="Label in French">{(id) => <Input id={id} value={form.labelFr} placeholder="Présenté par {sponsor}" onChange={(e) => set({ labelFr: e.target.value })} />}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Most at once per target" hint="Empty: no limit.">{(id) => <Input id={id} type="number" min={1} value={form.maxPerTarget} onChange={(e) => set({ maxPerTarget: e.target.value })} />}</Field>
          <Field label="Rank boost" hint="Moves it up in lists.">{(id) => <Input id={id} type="number" value={form.rankBoost} onChange={(e) => set({ rankBoost: e.target.value })} />}</Field>
          <Field label="Offering key" hint="Links it to a sales offering.">{(id) => <Input id={id} value={form.offeringKey} onChange={(e) => set({ offeringKey: e.target.value })} />}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price (CAD)">{(id) => <Input id={id} type="number" min={0} value={form.priceCad} onChange={(e) => set({ priceCad: e.target.value })} />}</Field>
          <Field label="Per">{(id) => <Select id={id} value={form.priceUnit} onChange={(e) => set({ priceUnit: e.target.value })}>{PRICE_UNITS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
        </div>
        <Switch checked={form.requiresPayment} onChange={(requiresPayment) => set({ requiresPayment })} label="Needs payment before it shows" description="Placements of this type stay off the site while awaiting payment." />
        <Switch checked={form.active} onChange={(active) => set({ active })} label="Can be booked" description="Off: no new bookings; existing ones carry on." />
      </div>
    </Drawer>
  );
}

function Placements() {
  const ss = useSS();
  const tax = useTaxonomy();
  const [viewPick, setView] = useState("bookings");
  // Bookings (GET /placements) are editors' and admins'; writers see the placement types only.
  const view = ss.can("placements.book") ? viewPick : "types";
  const [status, setStatus] = useState("live");
  const [typeKey, setTypeKey] = useState("");
  const [open, setOpen] = useState(null);
  const [openType, setOpenType] = useState(null);
  const list = useApi(view === "bookings" ? ssPath("/placements", { status, typeKey }) : null);
  const typesRes = useApi(ssPath("/placement-types"));
  const leadsRes = useApi(ss.can("placements.book") ? ssPath("/leads", { limit: 500 }) : null);
  const types = itemsOf(typesRes.data);
  const leads = itemsOf(leadsRes.data);
  const rows = itemsOf(list.data);
  const typeOf = useMemo(() => Object.fromEntries(types.map((t) => [t.key, t])), [types]);
  const target = (p) => (p.targetType === "hub" ? (() => { const c = parseCellId(p.targetId, tax); return c ? `${keyLabel(tax.pillars, c.pillar)} × ${keyLabel(tax.sectors, c.sector)}` : p.targetId; })() : p.targetId);
  const showPrice = ss.can("placements.revenue");
  return (
    <>
      <PageHeader title="Placements" description="What is featured, sponsored or presented on startupstory.ca, and when. The site shows each one's label while it is live."
        actions={view === "bookings" ? ss.can("placements.book") && <Button variant="primary" icon={Plus} disabled={!types.length} onClick={() => setOpen("new")}>Book a placement</Button>
          : ss.can("placementTypes.edit") && <Button variant="primary" icon={Plus} onClick={() => setOpenType("new")}>Add a type</Button>} />
      {ss.can("placements.book") && <Tabs label="Placements" value={view} onChange={setView} tabs={[{ key: "bookings", label: "Bookings" }, { key: "types", label: "Placement types" }]} />}
      {view === "bookings" ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {PLACEMENT_STATUSES.map((x) => (
              <button key={x.value} type="button" onClick={() => setStatus(x.value)} aria-pressed={status === x.value}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${status === x.value ? "bg-[#151035] text-white" : "bg-[#F1F0F5] text-[#4A4566] hover:bg-[#E3E0EE]"}`}>{x.label}</button>
            ))}
            <Select aria-label="Type" value={typeKey} onChange={(e) => setTypeKey(e.target.value)} className="ml-auto w-56"><option value="">Every type</option>{types.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</Select>
          </div>
          <ListState loading={list.loading && !list.data} error={!list.data && list.error} onRetry={list.reload} empty={!rows.length} emptyIcon={BadgeDollarSign}
            emptyTitle={`No ${labelIn(PLACEMENT_STATUSES, status).toLowerCase()} placements`} emptyBody={ss.can("placements.book") ? "Book one with Book a placement." : undefined}>
            <TableWrap>
              <thead><tr><th>Placement</th><th>On</th><th>Sponsor</th><th>Dates</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={idOf(p)} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => setOpen(p)}>
                    <td><b>{typeOf[p.typeKey]?.name || p.typeKey}</b><span className="block text-xs text-ttfc-muted">{fillSponsor(typeOf[p.typeKey]?.labelEn, p.sponsorName)}</span></td>
                    <td><span className="text-xs text-ttfc-muted">{labelIn(APPLIES_TO, p.targetType)}</span><span className="block">{target(p)}</span></td>
                    <td>{p.sponsorName || "—"}</td>
                    <td className="whitespace-nowrap">{shortDate(p.startsAt) || "—"} – {shortDate(p.endsAt) || "open"}</td>
                    <td><Badge tone={STATUS_TONE[p.status]}>{labelIn(PLACEMENT_STATUSES, p.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </ListState>
        </>
      ) : (
        <ListState loading={typesRes.loading && !typesRes.data} error={!typesRes.data && typesRes.error} onRetry={typesRes.reload} empty={!types.length} emptyIcon={BadgeDollarSign}
          emptyTitle="No placement types yet" emptyBody="The server adds the standard ones the first time it starts.">
          <TableWrap>
            <thead><tr><th>Type</th><th>Shown on</th><th>Label (EN / FR)</th><th>Limit</th>{showPrice && <th>Price</th>}<th>Bookable</th></tr></thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.key} className={ss.can("placementTypes.edit") ? "cursor-pointer hover:bg-[#F6F5FA]" : ""} onClick={() => ss.can("placementTypes.edit") && setOpenType(t)}>
                  <td><b>{t.name}</b><code className="block text-[11px] text-ttfc-muted">{t.key}</code></td>
                  <td>{labelIn(APPLIES_TO, t.appliesTo)}</td>
                  <td className="text-sm">{t.labelEn}<span className="block text-xs text-ttfc-muted">{t.labelFr}</span></td>
                  <td>{t.maxPerTarget || "—"}</td>
                  {showPrice && <td className="whitespace-nowrap">{t.priceCad ? `${money(t.priceCad)} ${labelIn(PRICE_UNITS, t.priceUnit)}` : "—"}{t.requiresPayment && <span className="block text-xs text-ttfc-muted">Paid first</span>}</td>}
                  <td>{t.active === false ? <Badge>Off</Badge> : <Badge tone="good">On</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </ListState>
      )}
      {open && <Booking key={open === "new" ? "new" : idOf(open)} record={open === "new" ? null : open} types={types} leads={leads} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); list.reload(); }} />}
      {openType && <TypeForm key={openType === "new" ? "new" : openType.key} record={openType === "new" ? null : openType} onClose={() => setOpenType(null)} onSaved={() => { setOpenType(null); typesRes.reload(); }} />}
    </>
  );
}

export default function SSPlacements() {
  return <SSPage><Placements /></SSPage>;
}
