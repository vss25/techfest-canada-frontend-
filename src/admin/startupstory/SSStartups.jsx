import { useState } from "react";
import { Building2, FileUp, Plus, Trash2 } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, ConfirmDialog, Drawer, ErrorState, Field, Input, LoadingState, Modal, PageHeader, Select, Switch, TableWrap, Textarea } from "../ui";
import { ListState, Pager, SSPage, SearchBox, TaxonomySelect } from "./SSParts";
import { useSS } from "./ssContext";
import { atLeast } from "./ssRights";
import { useTaxonomy } from "./ssHooks";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { PROVINCES, STARTUP_SOURCES, STARTUP_STAGES, STARTUP_STATUSES, SS_SITE, keyLabel, labelIn, money, shortDate, slugify } from "./ssFormat";

/* =========================================================
   StartupStory › Startup directory: every startup on
   startupstory.ca/startups (GET/POST/PATCH /console/ss/startups).
   Filters by place, stage and 5x5 cell; a side panel to add or edit
   one; a CSV import for many (never subscribes anyone). Only
   published startups are on the site. Writers add and edit; only
   admins delete.
========================================================= */

const STATUS_TONE = { draft: "warn", published: "good", hidden: "neutral" };
const EMPTY = {
  name: "", slug: "", website: "", tagline: "", taglineFr: "", description: "", descriptionFr: "", logoUrl: "", stage: "", foundedYear: "",
  city: "", province: "", teamSize: "", totalRaisedCad: "", pillar: "", sector: "", founders: "", linkedin: "", x: "", status: "draft", verified: false,
};
const s = (v) => (v === null || v === undefined ? "" : String(v));
const formOf = (d) => ({
  ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).filter((k) => !["founders", "linkedin", "x", "verified"].includes(k)).map((k) => [k, s(d?.[k])])),
  status: d?.status || "draft", verified: !!d?.verified,
  founders: (d?.founders || []).map((f) => [f.name, f.title, f.linkedin].map(s).join(" | ")).join("\n"),
  linkedin: s(d?.socials?.linkedin), x: s(d?.socials?.x),
});
const num = (v) => (String(v).trim() === "" ? null : Number(v));
/** The save body. Publishing, hiding and verifying are an editor's call: a writer's save leaves status and verified out
 *  (the server refuses a writer's save that carries them, except status "draft" on a new startup). */
const bodyOf = (f, { editor = true } = {}) => ({
  name: f.name.trim(), slug: f.slug.trim() || slugify(f.name), website: f.website.trim() || null, tagline: f.tagline.trim() || null, taglineFr: f.taglineFr.trim() || null,
  description: f.description.trim() || null, descriptionFr: f.descriptionFr.trim() || null, logoUrl: f.logoUrl.trim() || null, stage: f.stage || null,
  foundedYear: num(f.foundedYear), city: f.city.trim() || null, province: f.province || null, teamSize: num(f.teamSize), totalRaisedCad: num(f.totalRaisedCad),
  pillar: f.pillar || null, sector: f.sector || null, ...(editor ? { status: f.status, verified: !!f.verified } : {}),
  founders: f.founders.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [name, title = "", linkedin = ""] = l.split("|").map((x) => x.trim()); return { name, title, linkedin }; }).filter((x) => x.name),
  socials: { linkedin: f.linkedin.trim(), x: f.x.trim() },
});

function StartupForm({ record, onSaved, onDeleted, onClose }) {
  const toast = useToast();
  const ss = useSS();
  const [form, setForm] = useState(() => formOf(record));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isNew = !record;
  const save = async () => {
    setBusy(true);
    try {
      const editor = atLeast(ss.role, "editor");
      const out = isNew ? await ssApi.createStartup(bodyOf(form, { editor })) : await ssApi.updateStartup(idOf(record), bodyOf(form, { editor }));
      toast.success(isNew ? "Startup added." : "Saved.");
      onSaved(out?.startup || out);
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const field = (label, key, { hint, ...props } = {}) => (
    <Field label={label} hint={hint}>{(id) => <Input id={id} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} />}</Field>
  );
  return (
    <Drawer open onClose={onClose} title={isNew ? "Add a startup" : form.name || "Startup"} width="max-w-2xl"
      description={isNew ? "It stays a draft, off the site, until you set it to Published." : [record.claimedByEmail && `Claimed by ${record.claimedByEmail}`, record.source && labelIn(STARTUP_SOURCES, record.source)].filter(Boolean).join(" · ")}
      footer={<>
        <Button variant="primary" loading={busy} disabled={!form.name.trim()} onClick={save}>{isNew ? "Add startup" : "Save"}</Button>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        {!isNew && form.status === "published" && form.slug && <a href={`${SS_SITE}/startups/${form.slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ttfc-pink hover:underline">Open on startupstory.ca ↗</a>}
        {!isNew && ss.can("delete") && <Button variant="ghost" icon={Trash2} className="ml-auto" onClick={() => setConfirm(true)}>Delete</Button>}
      </>}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required>{(id) => <Input id={id} value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value, ...(isNew ? { slug: slugify(e.target.value) } : {}) })} />}</Field>
          <Field label="Address" hint={`${SS_SITE}/startups/${form.slug || "…"}`}>{(id) => <Input id={id} value={form.slug} onChange={(e) => set({ slug: slugify(e.target.value) })} />}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" hint={atLeast(ss.role, "editor") ? undefined : "An editor publishes or hides a startup."}>{(id) => <Select id={id} value={form.status} disabled={!atLeast(ss.role, "editor")} onChange={(e) => set({ status: e.target.value })}>{STARTUP_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          <div className="flex items-end pb-1.5"><Switch checked={form.verified} disabled={!atLeast(ss.role, "editor")} onChange={(verified) => set({ verified })} label="Verified" description="We checked the details with the startup." /></div>
        </div>
        {field("Website", "website", { placeholder: "https://…" })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("Tagline", "tagline", { maxLength: 160 })}
          {field("Tagline in French", "taglineFr", { maxLength: 160 })}
        </div>
        <Field label="Description">{(id) => <Textarea id={id} rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
        <Field label="Description in French">{(id) => <Textarea id={id} rows={3} value={form.descriptionFr} onChange={(e) => set({ descriptionFr: e.target.value })} />}</Field>
        {field("Logo address", "logoUrl", { placeholder: "https://… (empty: the logo of the matching TTFC company)", hint: "Empty uses the logo the TTFC panel already has for this company, if any." })}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Stage">{(id) => <Select id={id} value={form.stage} onChange={(e) => set({ stage: e.target.value })}><option value="">Not set</option>{STARTUP_STAGES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          {field("Founded", "foundedYear", { type: "number", min: 1900, max: 2100 })}
          {field("Team size", "teamSize", { type: "number", min: 0 })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("City", "city")}
          <Field label="Province">{(id) => <Select id={id} value={form.province} onChange={(e) => set({ province: e.target.value })}><option value="">Not set</option>{PROVINCES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          {field("Raised in all (CAD)", "totalRaisedCad", { type: "number", min: 0 })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pillar">{(id) => <TaxonomySelect id={id} kind="pillar" value={form.pillar} onChange={(pillar) => set({ pillar })} />}</Field>
          <Field label="Sector">{(id) => <TaxonomySelect id={id} kind="sector" value={form.sector} onChange={(sector) => set({ sector })} />}</Field>
        </div>
        <Field label="Founders" hint="One per line: Name | Title | LinkedIn address">{(id) => <Textarea id={id} rows={3} value={form.founders} onChange={(e) => set({ founders: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("LinkedIn page", "linkedin", { placeholder: "https://www.linkedin.com/company/…" })}
          {field("X (Twitter)", "x", { placeholder: "https://x.com/…" })}
        </div>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} confirmLabel="Delete startup" title={`Delete ${form.name}?`}
        body="It comes off startupstory.ca and out of the directory, with its profile. Its funding rounds stay. This can't be undone."
        onConfirm={async () => { await ssApi.deleteStartup(idOf(record)); toast.success("Deleted."); onDeleted(); }} />
    </Drawer>
  );
}

function EditOne({ id, onSaved, onDeleted, onClose }) {
  const { data, error, loading, reload } = useApi(ssPath(`/startups/${encodeURIComponent(id)}`));
  const record = data?.startup || data;
  if (loading && !data) return <Drawer open onClose={onClose} title="Startup"><LoadingState /></Drawer>;
  if (!record || error) return <Drawer open onClose={onClose} title="Startup"><ErrorState error={error} onRetry={reload} /></Drawer>;
  return <StartupForm record={record} onSaved={onSaved} onDeleted={onDeleted} onClose={onClose} />;
}

function ImportCsv({ open, onClose, onDone }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const close = () => { if (!busy) { setFile(null); setResult(null); onClose(); } };
  const run = async () => {
    setBusy(true);
    try { const out = await ssApi.importStartups(file); setResult(out || {}); onDone(); }
    catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  // The server answers { imported, skipped: [{ line, reason }] }.
  const errors = Array.isArray(result?.skipped) ? result.skipped : Array.isArray(result?.errors) ? result.errors : [];
  return (
    <Modal open={open} onClose={close} title="Import startups from a CSV" size="lg"
      description="Columns: name, website, city, province, stage, pillar, sector, founderName, linkedin. New startups arrive as drafts; nobody is subscribed to anything."
      footer={result ? <Button variant="primary" onClick={close}>Done</Button> : <>
        <Button onClick={close} disabled={busy}>Cancel</Button>
        <Button variant="primary" icon={FileUp} loading={busy} disabled={!file} onClick={run}>Import</Button>
      </>}>
      {result ? (
        <div className="flex flex-col gap-3">
          <Banner tone={errors.length ? "warn" : "good"} title="Imported">
            {[`${Number(result.imported) || 0} imported`, errors.length && `${errors.length} skipped`].filter(Boolean).join(" · ")}
          </Banner>
          {errors.length > 0 && (
            <ul className="max-h-48 list-disc overflow-auto pl-5 text-sm text-[#991B1B]">
              {errors.slice(0, 50).map((e, i) => <li key={i}>{typeof e === "string" ? e : [(e.line || e.row) && `Line ${e.line || e.row}`, e.reason || e.error || e.message].filter(Boolean).join(": ")}</li>)}
            </ul>
          )}
        </div>
      ) : (
        <Field label="CSV file" hint="Up to a few thousand rows. The first row is the column names.">{(id) => <input id={id} type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm" />}</Field>
      )}
    </Modal>
  );
}

function Startups() {
  const tax = useTaxonomy();
  const [filters, setFilters] = useState({ q: "", province: "", stage: "", pillar: "", sector: "", status: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);   // "new" | id
  const [importing, setImporting] = useState(false);
  const q = useDebounced(filters.q.trim(), 300);
  const { data, error, loading, reload } = useApi(ssPath("/startups", { ...filters, q, page, limit: 50 }));
  const rows = itemsOf(data);
  const setF = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const any = Object.values(filters).some(Boolean);
  return (
    <>
      <PageHeader title="Startup directory" description="Every startup on startupstory.ca/startups. Only published ones are on the site; drafts wait here for a check."
        actions={<>
          <Button icon={FileUp} onClick={() => setImporting(true)}>Import CSV</Button>
          <Button variant="primary" icon={Plus} onClick={() => setOpen("new")}>Add a startup</Button>
        </>} />
      <div className="mb-4 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <SearchBox value={filters.q} onChange={(v) => setF({ q: v })} placeholder="Name, city or founder" className="sm:col-span-3 xl:col-span-2" />
        <Select aria-label="Province" value={filters.province} onChange={(e) => setF({ province: e.target.value })}><option value="">All provinces</option>{PROVINCES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>
        <Select aria-label="Stage" value={filters.stage} onChange={(e) => setF({ stage: e.target.value })}><option value="">All stages</option>{STARTUP_STAGES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>
        <TaxonomySelect kind="pillar" value={filters.pillar} onChange={(pillar) => setF({ pillar })} blank="All pillars" />
        <TaxonomySelect kind="sector" value={filters.sector} onChange={(sector) => setF({ sector })} blank="All sectors" />
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {[{ value: "", label: "Any status" }, ...STARTUP_STATUSES].map((x) => (
          <button key={x.value} type="button" onClick={() => setF({ status: x.value })} aria-pressed={filters.status === x.value}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${filters.status === x.value ? "bg-[#151035] text-white" : "bg-[#F1F0F5] text-[#4A4566] hover:bg-[#E3E0EE]"}`}>{x.label}</button>
        ))}
      </div>
      <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Building2}
        emptyTitle={any ? "No startups match" : "No startups yet"} emptyBody={any ? "Change the filters." : "Add one, import a CSV, or wait for Get featured submissions."}>
        <TableWrap>
          <thead><tr><th>Startup</th><th>Where</th><th>Stage</th><th>5x5 cell</th><th>Raised</th><th>Status</th><th>Added</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={idOf(r)} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => setOpen(idOf(r))}>
                <td>
                  <span className="flex items-center gap-2.5">
                    {r.logoUrl ? <img src={r.logoUrl} alt="" className="h-8 w-8 rounded-md border border-[#F0EEF6] object-contain" /> : <span className="h-8 w-8 rounded-md bg-[#F1F0F5]" aria-hidden="true" />}
                    <span className="min-w-0">
                      <button type="button" className="font-semibold text-[#151035] hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(idOf(r)); }}>{r.name}</button>
                      {r.tagline && <span className="block max-w-[280px] truncate text-xs text-ttfc-muted">{r.tagline}</span>}
                    </span>
                  </span>
                </td>
                <td className="whitespace-nowrap">{[r.city, r.province].filter(Boolean).join(", ") || "—"}</td>
                <td className="whitespace-nowrap">{labelIn(STARTUP_STAGES, r.stage) || "—"}</td>
                <td className="max-w-[220px] text-xs">{r.pillar || r.sector ? [keyLabel(tax.pillars, r.pillar), keyLabel(tax.sectors, r.sector)].filter(Boolean).join(" × ") : "—"}</td>
                <td className="whitespace-nowrap tabular-nums">{money(r.totalRaisedCad) || "—"}</td>
                <td><span className="flex flex-wrap gap-1"><Badge tone={STATUS_TONE[r.status] || "neutral"}>{labelIn(STARTUP_STATUSES, r.status)}</Badge>{r.verified && <Badge tone="good">Verified</Badge>}{r.claimedAt && <Badge tone="purple">Claimed</Badge>}{r.featured && <Badge tone="orange">Featured</Badge>}</span></td>
                <td className="whitespace-nowrap text-xs text-ttfc-muted">{shortDate(r.createdAt)}<br />{labelIn(STARTUP_SOURCES, r.source)}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager page={data?.page || page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </ListState>
      {open === "new" && <StartupForm record={null} onClose={() => setOpen(null)} onSaved={(r) => { reload(); setOpen(idOf(r) || null); }} onDeleted={() => {}} />}
      {open && open !== "new" && <EditOne key={open} id={open} onClose={() => setOpen(null)} onSaved={() => { reload(); setOpen(null); }} onDeleted={() => { reload(); setOpen(null); }} />}
      <ImportCsv open={importing} onClose={() => setImporting(false)} onDone={reload} />
    </>
  );
}

export default function SSStartups() {
  return <SSPage><Startups /></SSPage>;
}
