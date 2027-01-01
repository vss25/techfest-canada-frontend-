import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Landmark, Newspaper, Plus, Trash2 } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, ConfirmDialog, Drawer, Field, Input, PageHeader, Select, TableWrap } from "../ui";
import { ListState, Pager, SSPage, SearchBox, StartupPicker } from "./SSParts";
import { useSS } from "./ssContext";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { CURRENCIES, ROUND_STATUSES, STARTUP_STAGES, fromLocalInput, labelIn, money, shortDate, toDateInput } from "./ssFormat";

/* =========================================================
   StartupStory › Funding rounds: the rounds on startupstory.ca/funding
   and in The Funding Desk (GET/POST/PATCH /console/ss/funding). Only
   published rounds are public. "Draft this week's Funding Desk" makes
   a Sanity draft story from the last 7 days' published rounds
   (POST /funding/roundup-draft) and opens it in the Story editor.
========================================================= */

const s = (v) => (v === null || v === undefined ? "" : String(v));
const formOf = (r) => ({
  startupId: s(r?.startupId?._id || r?.startupId || r?.startup?._id || r?.startup?.id), startupName: s(r?.startup?.name || r?.startupName),
  stage: s(r?.stage), currency: r?.currency || "CAD", amountOriginal: s(r?.amountOriginal ?? r?.amountCad), amountCad: s(r?.amountCad),
  investors: (r?.investors || []).join(", "), announcedAt: toDateInput(r?.announcedAt), sourceUrl: s(r?.sourceUrl), storySlug: s(r?.storySlug), status: r?.status || "draft",
});
const num = (v) => (String(v).trim() === "" ? null : Number(v));
const bodyOf = (f) => ({
  startupId: f.startupId, stage: f.stage || null, currency: f.currency, amountOriginal: num(f.amountOriginal),
  amountCad: f.currency === "CAD" ? num(f.amountOriginal) : num(f.amountCad),
  investors: f.investors.split(",").map((x) => x.trim()).filter(Boolean), announcedAt: fromLocalInput(f.announcedAt) || null,
  sourceUrl: f.sourceUrl.trim() || null, storySlug: f.storySlug.trim() || null, status: f.status,
});

function RoundForm({ record, onClose, onSaved }) {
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
      if (isNew) await ssApi.createRound(bodyOf(form)); else await ssApi.updateRound(idOf(record), bodyOf(form));
      toast.success(isNew ? "Round added." : "Saved.");
      onSaved();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Drawer open onClose={onClose} title={isNew ? "Add a funding round" : `${form.startupName || "Round"}: ${labelIn(STARTUP_STAGES, form.stage) || "round"}`}
      description={isNew ? "A draft until you set it to Published." : `Round id ${idOf(record)} (for a funding table in a story)`}
      footer={<>
        <Button variant="primary" loading={busy} disabled={!form.startupId} onClick={save}>{isNew ? "Add round" : "Save"}</Button>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        {!isNew && ss.can("delete") && <Button variant="ghost" icon={Trash2} className="ml-auto" onClick={() => setConfirm(true)}>Delete</Button>}
      </>}>
      <div className="flex flex-col gap-4">
        <Field label="Startup" required>{(id) => <StartupPicker id={id} value={form.startupId} label={form.startupName} onChange={(v, st) => set({ startupId: v, startupName: st?.name || "" })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stage">{(id) => <Select id={id} value={form.stage} onChange={(e) => set({ stage: e.target.value })}><option value="">Not set</option>{STARTUP_STAGES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          <Field label="Status">{(id) => <Select id={id} value={form.status} onChange={(e) => set({ status: e.target.value })}>{ROUND_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Currency">{(id) => <Select id={id} value={form.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          <Field label={`Amount (${form.currency})`}>{(id) => <Input id={id} type="number" min={0} value={form.amountOriginal} onChange={(e) => set({ amountOriginal: e.target.value })} />}</Field>
          {form.currency !== "CAD" && <Field label="In CAD" hint="For totals and sorting.">{(id) => <Input id={id} type="number" min={0} value={form.amountCad} onChange={(e) => set({ amountCad: e.target.value })} />}</Field>}
        </div>
        <Field label="Investors" hint="Separated by commas. The lead investor first.">{(id) => <Input id={id} value={form.investors} onChange={(e) => set({ investors: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Announced">{(id) => <Input id={id} type="date" value={form.announcedAt} onChange={(e) => set({ announcedAt: e.target.value })} />}</Field>
          <Field label="Story address" hint="The StartupStory story about it, if any.">{(id) => <Input id={id} value={form.storySlug} onChange={(e) => set({ storySlug: e.target.value })} />}</Field>
        </div>
        <Field label="Source" hint="Where it was announced (press release, news story).">{(id) => <Input id={id} value={form.sourceUrl} placeholder="https://…" onChange={(e) => set({ sourceUrl: e.target.value })} />}</Field>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} confirmLabel="Delete round" title="Delete this funding round?" body="It comes off startupstory.ca and out of every funding table. This can't be undone."
        onConfirm={async () => { await ssApi.deleteRound(idOf(record)); toast.success("Deleted."); onSaved(); }} />
    </Drawer>
  );
}

function Funding() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [desk, setDesk] = useState(null);
  const term = useDebounced(q.trim(), 300);
  const { data, error, loading, reload } = useApi(ssPath("/funding", { q: term, status, page }));
  const rows = itemsOf(data);
  const roundup = async () => {
    setDrafting(true);
    try { const out = await ssApi.roundupDraft(); setDesk(out?.storyId || ""); toast.success("The Funding Desk draft is ready."); }
    catch (err) { toast.error(err); } finally { setDrafting(false); }
  };
  const copy = (id) => navigator.clipboard?.writeText(id).then(() => toast.success("Round id copied."), () => {});
  return (
    <>
      <PageHeader title="Funding rounds" description="Canadian startup rounds for startupstory.ca/funding and The Funding Desk. Only published rounds are public."
        actions={<>
          <Button icon={Newspaper} loading={drafting} onClick={roundup}>Draft this week's Funding Desk</Button>
          <Button variant="primary" icon={Plus} onClick={() => setOpen("new")}>Add a round</Button>
        </>} />
      {desk !== null && (
        <Banner tone="good" className="mb-4" title="The Funding Desk draft is in Stories"
          action={desk ? <Link to={`/admin/ss/stories/${encodeURIComponent(desk)}`} className="whitespace-nowrap font-semibold text-ttfc-pink hover:underline">Open it in the Story editor</Link> : null}>
          Made from the last 7 days' published rounds, in the section The Funding Desk. Edit it, then stage and publish it.
        </Banner>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Startup or investor" className="w-full max-w-sm" />
        <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-44"><option value="">Any status</option>{ROUND_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>
      </div>
      <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Landmark}
        emptyTitle={term || status ? "No rounds match" : "No funding rounds yet"} emptyBody={term || status ? "Change the search." : "Add the first round."}>
        <TableWrap>
          <thead><tr><th>Startup</th><th>Stage</th><th>Amount</th><th>Investors</th><th>Announced</th><th>Status</th><th><span className="sr-only">Id</span></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={idOf(r)} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => setOpen(r)}>
                <td className="font-semibold">{r.startup?.name || r.startupName || "—"}</td>
                <td className="whitespace-nowrap">{labelIn(STARTUP_STAGES, r.stage) || "—"}</td>
                <td className="whitespace-nowrap tabular-nums">{money(r.amountCad) || "—"}{r.currency === "USD" && r.amountOriginal ? <span className="block text-xs text-ttfc-muted">{money(r.amountOriginal, "USD")}</span> : null}</td>
                <td className="max-w-[260px] truncate text-sm">{(r.investors || []).join(", ") || "—"}</td>
                <td className="whitespace-nowrap">{shortDate(r.announcedAt) || "—"}</td>
                <td><Badge tone={r.status === "published" ? "good" : "warn"}>{labelIn(ROUND_STATUSES, r.status)}</Badge></td>
                <td><Button size="sm" variant="ghost" icon={Copy} aria-label="Copy the round id" title="Copy the round id (for a funding table)" onClick={(e) => { e.stopPropagation(); copy(idOf(r)); }} /></td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager page={data?.page || page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </ListState>
      {open && <RoundForm key={open === "new" ? "new" : idOf(open)} record={open === "new" ? null : open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }} />}
    </>
  );
}

export default function SSFunding() {
  return <SSPage><Funding /></SSPage>;
}
