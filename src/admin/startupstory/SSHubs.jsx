import { useMemo, useState } from "react";
import { Pencil, Send, Upload } from "lucide-react";
import { useApi } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, Card, ConfirmDialog, EditPanel, Field, Input, PageHeader, Select, Textarea, focusRing } from "../ui";
import { ChangeBadge } from "../cms/workflow";
import { ListState, SSPage } from "./SSParts";
import { useSS } from "./ssContext";
import { useCmsDocs, useTaxonomy } from "./ssHooks";
import { ssApi } from "./ssApi";
import { PUBLIC_CELLS, idOf } from "./ssPaths";
import { HUB_MODULES, SS_SITE, cellIdOf } from "./ssFormat";

/* =========================================================
   StartupStory › 5x5 grid & hubs. The five technology pillars × the
   five sectors (the same 5x5 as TTFC's Catalyst Awards). Each cell
   has a hub page on startupstory.ca/hubs/<pillar>-<sector>: its
   headline and intro (English and French), a lead story, which
   modules show, and a TTFC event. Counts are published startups
   (GET /public/ss/cells/summary). Hub pages are Sanity "hubCell"
   documents: saved, staged and published like stories (editors and
   admins). Admins can rename the pillars and sectors; their keys
   never change once used.
========================================================= */

const s = (v) => (v === null || v === undefined ? "" : String(v));
const refId = (v) => s(v && typeof v === "object" ? v._ref : v);
const formOf = (d) => ({
  headline: s(d?.headline), headlineFr: s(d?.headlineFr), intro: s(d?.intro), introFr: s(d?.introFr),
  leadStory: refId(d?.leadStory), modules: Array.isArray(d?.modules) ? d.modules : ["stories", "startups", "cta"], eventRef: s(d?.eventRef),
});
const bodyOf = (f, cellId) => ({
  cellId, headline: f.headline.trim() || null, headlineFr: f.headlineFr.trim() || null, intro: f.intro.trim() || null, introFr: f.introFr.trim() || null,
  leadStory: f.leadStory || null, modules: f.modules, eventRef: f.eventRef.trim() || null,
});

function HubEditor({ cellId, title, doc, stories, canEdit, onChanged, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(() => formOf(doc));
  const [base, setBase] = useState(() => formOf(doc));
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(""); // "publish" | "unpublish"
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const save = async () => {
    setBusy("save");
    try {
      const out = doc ? await ssApi.cmsUpdate("hubCell", idOf(doc), bodyOf(form, cellId)) : await ssApi.cmsCreate("hubCell", bodyOf(form, cellId));
      setBase(form);
      onChanged(out);
      return out;
    } catch (err) { toast.error(err); return null; } finally { setBusy(""); }
  };
  const stage = async () => {
    const saved = dirty || !doc ? await save() : doc;
    if (!saved) return;
    setBusy("stage");
    try { await ssApi.cmsStage("hubCell", idOf(saved)); toast.success("Sent to staging."); onChanged(); }
    catch (err) { toast.error(err); } finally { setBusy(""); }
  };
  const staged = !!doc?.staged && !doc?.hasDraft && !dirty;
  const toggle = (m) => set({ modules: form.modules.includes(m) ? form.modules.filter((x) => x !== m) : [...form.modules, m] });
  return (
    <EditPanel open title={`Hub: ${title}`} description={`${SS_SITE}/hubs/${cellId}`} onClose={onClose}
      footer={canEdit ? <>
        {doc && <ChangeBadge doc={doc} />}
        <Button loading={busy === "save"} disabled={!!busy || !dirty} onClick={() => save().then((ok) => ok && toast.success("Saved. Not on the site yet."))}>Save draft</Button>
        <Button variant={staged ? "secondary" : "primary"} icon={Send} loading={busy === "stage"} disabled={!!busy || (!dirty && !doc?.hasDraft && !!doc)} onClick={stage}>Stage</Button>
        <Button variant={staged ? "primary" : "secondary"} icon={Upload} disabled={!!busy || !staged} onClick={() => setConfirm("publish")}>Publish</Button>
        {doc && !doc.unpublished && <Button variant="ghost" disabled={!!busy} onClick={() => setConfirm("unpublish")}>Unpublish</Button>}
      </> : <span className="text-xs text-ttfc-muted">Editors and admins change hub pages.</span>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Headline">{(id) => <Input id={id} value={form.headline} disabled={!canEdit} placeholder={title} onChange={(e) => set({ headline: e.target.value })} />}</Field>
        <Field label="Headline in French">{(id) => <Input id={id} value={form.headlineFr} disabled={!canEdit} onChange={(e) => set({ headlineFr: e.target.value })} />}</Field>
        <Field label="Intro">{(id) => <Textarea id={id} rows={3} value={form.intro} disabled={!canEdit} onChange={(e) => set({ intro: e.target.value })} />}</Field>
        <Field label="Intro in French">{(id) => <Textarea id={id} rows={3} value={form.introFr} disabled={!canEdit} onChange={(e) => set({ introFr: e.target.value })} />}</Field>
        <Field label="Lead story">
          {(id) => (
            <Select id={id} value={form.leadStory} disabled={!canEdit} onChange={(e) => set({ leadStory: e.target.value })}>
              <option value="">The newest story in this cell</option>
              {stories.map((st) => <option key={idOf(st)} value={idOf(st)}>{st.title || idOf(st)}</option>)}
            </Select>
          )}
        </Field>
        <Field label="TTFC event" hint="The event key shown in the event module, e.g. ttfc-2027-toronto. Empty: the next TTFC event.">
          {(id) => <Input id={id} value={form.eventRef} disabled={!canEdit} onChange={(e) => set({ eventRef: e.target.value })} />}
        </Field>
      </div>
      <fieldset className="mt-4">
        <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">What the hub page shows</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {HUB_MODULES.map((m) => (
            <label key={m.value} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!canEdit} checked={form.modules.includes(m.value)} onChange={() => toggle(m.value)} /> {m.label}</label>
          ))}
        </div>
      </fieldset>
      <ConfirmDialog open={confirm === "unpublish"} onClose={() => setConfirm("")} confirmLabel="Unpublish hub" title={`Unpublish the ${title} hub?`}
        body="Its page on startupstory.ca goes back to the standard hub; the text is kept here as a draft."
        onConfirm={async () => { await ssApi.cmsUnpublish("hubCell", idOf(doc)); toast.success("Unpublished."); onChanged(); }} />
      <ConfirmDialog open={confirm === "publish"} onClose={() => setConfirm("")} tone="default" confirmLabel="Publish hub" title={`Publish the ${title} hub?`}
        body="The staged version goes on startupstory.ca."
        onConfirm={async () => { await ssApi.cmsPublish("hubCell", idOf(doc)); toast.success("Published."); onChanged(); }} />
    </EditPanel>
  );
}

function LabelsEditor({ open, onClose, tax, onSaved }) {
  const toast = useToast();
  const [rows, setRows] = useState(() => ({ pillars: tax.pillars.map((x) => ({ ...x })), sectors: tax.sectors.map((x) => ({ ...x })) }));
  const set = (kind, i, patch) => setRows((r) => ({ ...r, [kind]: r[kind].map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const save = async () => {
    await ssApi.saveTaxonomy(rows);
    toast.success("Labels saved. The site picks them up within the hour.");
    onSaved();
  };
  return (
    <ConfirmDialog open={open} onClose={onClose} onConfirm={save} tone="default" confirmLabel="Save labels" title="Pillar and sector names" body="The keys (used in addresses and data) never change; only the names people read.">
      <div className="flex flex-col gap-3">
        {["pillars", "sectors"].map((kind) => (
          <div key={kind} className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold capitalize">{kind}</p>
            {rows[kind].map((x, i) => (
              <div key={x.key} className="grid grid-cols-[80px_1fr_1fr] items-center gap-2">
                <code className="truncate text-xs text-ttfc-muted">{x.key}</code>
                <Input aria-label={`${x.key} in English`} value={x.label || ""} onChange={(e) => set(kind, i, { label: e.target.value })} />
                <Input aria-label={`${x.key} in French`} value={x.labelFr || ""} onChange={(e) => set(kind, i, { labelFr: e.target.value })} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </ConfirmDialog>
  );
}

function Hubs() {
  const ss = useSS();
  const tax = useTaxonomy();
  const cells = useApi(PUBLIC_CELLS);
  // Hub pages and the story picker go through /cms-ss, editor+ for hubs: writers see the grid and counts only.
  const hubs = useCmsDocs(ss.can("site.edit") ? "hubCell" : null);
  const stories = useCmsDocs(ss.can("site.edit") ? "story" : null);
  const [open, setOpen] = useState("");
  const [labels, setLabels] = useState(false);
  const byCell = useMemo(() => Object.fromEntries(hubs.docs.map((d) => [d.cellId, d])), [hubs.docs]);
  const counts = cells.data?.cells || {};
  const canEdit = ss.can("site.edit");
  const openParts = open ? { p: tax.pillars.find((p) => open.startsWith(`${p.key}-`)), s: tax.sectors.find((x) => open.endsWith(`-${x.key}`)) } : {};
  const usingSeed = !tax.raw && !tax.loading;
  return (
    <>
      <PageHeader title="5x5 grid & hubs" description="The five technology pillars across the five sectors. Each cell is a hub page on startupstory.ca/hubs. Pick a cell to edit its hub."
        actions={ss.can("taxonomy.edit") && <Button icon={Pencil} disabled={!tax.raw} onClick={() => setLabels(true)}>Rename pillars and sectors</Button>} />
      {usingSeed && <Banner tone="warn" className="mb-4" title="Showing the standard 5x5">The server's list couldn't be loaded{tax.error ? ` (${tax.error.message})` : ""}; these are the seeded names.</Banner>}
      {cells.error && <p className="mb-3 text-xs text-ttfc-muted">Startup counts couldn't be loaded ({cells.error.message}).</p>}
      <ListState loading={tax.loading && hubs.loading} error={null}>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] border-separate border-spacing-1 p-2 text-sm">
            <thead>
              <tr>
                <th className="w-[170px]" />
                {tax.sectors.map((x) => <th key={x.key} scope="col" className="px-2 pb-1 text-left align-bottom text-xs font-semibold text-[#4A4566]">{x.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {tax.pillars.map((p) => (
                <tr key={p.key}>
                  <th scope="row" className="pr-2 text-left text-xs font-semibold text-[#151035]">{p.label}</th>
                  {tax.sectors.map((x) => {
                    const id = cellIdOf(p.key, x.key);
                    const hub = byCell[id];
                    const n = counts[id]?.startups;
                    const on = open === id;
                    return (
                      <td key={x.key} className="p-0">
                        <button type="button" onClick={() => setOpen(on ? "" : id)} aria-pressed={on}
                          className={`flex h-[86px] w-full flex-col items-start justify-between rounded-[10px] border p-2.5 text-left transition ${on ? "border-[#151035] bg-[#151035] text-white" : "border-[#E3E0EE] bg-white hover:bg-[#F6F5FA]"} ${focusRing}`}>
                          <span className="text-[22px] font-bold leading-none tabular-nums">{n ?? "—"}</span>
                          <span className={`text-[11px] ${on ? "text-white/80" : "text-ttfc-muted"}`}>{n === 1 ? "startup" : "startups"}</span>
                          <span className="flex flex-wrap gap-1">
                            {hub ? (hub.hasDraft || hub.staged || hub.unpublished ? <ChangeBadge doc={hub} /> : <Badge tone="good">Hub live</Badge>) : <Badge tone="neutral">No hub page</Badge>}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </ListState>
      {hubs.error && <p className="mt-3 text-sm text-[#B91C1C]">Hub pages couldn't be loaded: {hubs.error.message}</p>}
      {open && openParts.p && openParts.s && (
        <HubEditor key={`${open}-${idOf(byCell[open])}`} cellId={open} title={`${openParts.p.label} × ${openParts.s.label}`} doc={byCell[open] || null}
          stories={stories.docs} canEdit={canEdit} onClose={() => setOpen("")} onChanged={() => hubs.reload()} />
      )}
      {labels && <LabelsEditor open onClose={() => setLabels(false)} tax={tax} onSaved={tax.reload} />}
    </>
  );
}

export default function SSHubs() {
  return <SSPage><Hubs /></SSPage>;
}
