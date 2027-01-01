import { useMemo, useState } from "react";
import { KanbanSquare, Mail } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, Drawer, Field, Input, PageHeader, Select, Textarea, focusRing } from "../ui";
import { ListState, SSPage, SearchBox } from "./SSParts";
import { useSS } from "./ssContext";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { LEAD_STAGES, labelIn, leadsByStage, money, shortDate, shortDateTime, toDateInput } from "./ssFormat";

/** A follow-up day for the date input: "YYYY-MM-DD" as it is (no time-zone shift), or from an ISO time. */
const dayOf = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : toDateInput(v));

/* =========================================================
   StartupStory › Leads & PR deals: a board by stage (New, Contacted,
   Proposal, Won, Nurture, Lost) of everyone who may buy a feature,
   a sponsored story or a hub: Get featured submissions, profile
   claims, outreach replies and imports (GET /console/ss/leads).
   Drag a card to another column, or open it to set who handles it,
   the follow-up date, what they're interested in and a note.
   Writers see their own leads and never deal values; only admins
   set a deal's value (the server enforces both).
========================================================= */

const SOURCE = { "startupstory-feature": "Get featured", "startupstory-claim": "Profile claim", sendler: "LinkedIn outreach", import: "Import" };
const STAGE_TONE = { new: "pink", contacted: "purple", proposal: "orange", won: "good", nurture: "neutral", lost: "neutral" };
const nameOf = (l) => l?.leadName || l?.name || [l?.firstName, l?.lastName].filter(Boolean).join(" ") || l?.email || "No name";
const assigneeOf = (l) => (l?.assignedTo && typeof l.assignedTo === "object" ? l.assignedTo.name || l.assignedTo.email : l?.assignedToName || "");

function LeadPanel({ lead, offerings, staff, onClose, onSaved }) {
  const ss = useSS();
  const toast = useToast();
  const assignedId = String(lead.assignedTo && typeof lead.assignedTo === "object" ? idOf(lead.assignedTo) : lead.assignedTo || "");
  const [form, setForm] = useState({
    ssStage: lead.ssStage || "new", assignedTo: assignedId, followUpDate: dayOf(lead.followUpDate),
    dealSize: lead.dealSize ?? "", offeringKeys: Array.isArray(lead.offeringKeys) ? lead.offeringKeys : [], note: "",
  });
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const save = async () => {
    setBusy(true);
    try {
      const body = {
        // The server keeps followUpDate as "YYYY-MM-DD" (a day, no time zone) and wants dealSize as a number.
        ssStage: form.ssStage, followUpDate: form.followUpDate || null, offeringKeys: form.offeringKeys,
        ...(staff ? { assignedTo: form.assignedTo || null } : {}),
        ...(ss.can("leads.dealSize.edit") && form.dealSize !== "" ? { dealSize: Number(form.dealSize) || 0 } : {}),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      };
      const out = await ssApi.updateLead(idOf(lead), body);
      toast.success("Saved.");
      onSaved(out?.lead || out || { ...lead, ...body });
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  // The lead's notes: the text it came with (lead.notes, a string) and the notes added here (contactLog, when sent).
  const notes = [
    ...(typeof lead.notes === "string" && lead.notes.trim() ? [{ text: lead.notes.trim(), at: lead.createdAt }] : Array.isArray(lead.notes) ? lead.notes : []),
    ...(Array.isArray(lead.contactLog) ? lead.contactLog.map((c) => ({ text: c.notes || "", at: c.date || "" })) : []),
  ].filter((n) => n.text || typeof n === "string");
  return (
    <Drawer open onClose={onClose} title={nameOf(lead)} description={[lead.companyName || lead.company, SOURCE[lead.source] || lead.source, shortDate(lead.createdAt)].filter(Boolean).join(" · ")}
      footer={<><Button variant="primary" loading={busy} onClick={save}>Save</Button><Button onClick={onClose} disabled={busy}>Cancel</Button></>}>
      <div className="flex flex-col gap-4">
        {lead.email && <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#E3E0EE] px-3 py-1.5 text-[13px] font-semibold text-[#151035] hover:bg-[#F6F5FA]"><Mail className="h-4 w-4" aria-hidden="true" />{lead.email}</a>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stage">{(id) => <Select id={id} value={form.ssStage} onChange={(e) => set({ ssStage: e.target.value })}>{LEAD_STAGES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>}</Field>
          <Field label="Follow up on">{(id) => <Input id={id} type="date" value={form.followUpDate} onChange={(e) => set({ followUpDate: e.target.value })} />}</Field>
        </div>
        {staff && (
          <Field label="Who handles it">
            {(id) => (
              <Select id={id} value={form.assignedTo} onChange={(e) => set({ assignedTo: e.target.value })}>
                <option value="">Nobody yet</option>
                {staff.map((p) => <option key={idOf(p)} value={idOf(p)}>{p.name || p.email}</option>)}
              </Select>
            )}
          </Field>
        )}
        {!staff && assigneeOf(lead) && <p className="text-sm">Handled by <b>{assigneeOf(lead)}</b></p>}
        {ss.can("leads.dealSize") && (
          <Field label="Deal value (CAD)" hint={ss.can("leads.dealSize.edit") ? "What it's worth if won." : "Only admins change it."}>
            {(id) => <Input id={id} type="number" min={0} value={form.dealSize} disabled={!ss.can("leads.dealSize.edit")} onChange={(e) => set({ dealSize: e.target.value })} />}
          </Field>
        )}
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Interested in</legend>
          {offerings.length ? (
            <div className="flex flex-col gap-1.5">
              {offerings.map((o) => (
                <label key={o.key} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.offeringKeys.includes(o.key)} onChange={() => set({ offeringKeys: form.offeringKeys.includes(o.key) ? form.offeringKeys.filter((k) => k !== o.key) : [...form.offeringKeys, o.key] })} />
                  {o.name}
                </label>
              ))}
            </div>
          ) : <p className="text-sm text-ttfc-muted">No placement types yet (Placements › Types).</p>}
        </fieldset>
        <Field label="Add a note" hint="Kept on the lead with your name and the time.">{(id) => <Textarea id={id} rows={3} value={form.note} onChange={(e) => set({ note: e.target.value })} />}</Field>
        {notes.length > 0 && (
          <ul className="flex flex-col gap-2">
            {notes.slice().reverse().map((n, i) => (
              <li key={i} className="rounded-[10px] bg-[#F6F5FA] px-3 py-2 text-sm">
                <p className="whitespace-pre-wrap text-[#151035]">{n.text || n.note || String(n)}</p>
                <p className="mt-0.5 text-[11px] text-ttfc-muted">{[n.by || n.author, shortDateTime(n.at || n.createdAt)].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}

function Leads() {
  const ss = useSS();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [drag, setDrag] = useState("");
  const term = useDebounced(q.trim(), 300);
  const { data, error, loading, reload, setData } = useApi(ssPath("/leads", { q: term, limit: 500 }));
  const types = useApi(ssPath("/placement-types"));
  // Who a lead can be given to: editors and admins (GET /staff/options → { items: [{ id, name }] }); writers don't assign.
  const staffRes = useApi(ss.can("leads.all") ? ssPath("/staff/options") : null);
  const leads = itemsOf(data);
  const cols = useMemo(() => leadsByStage(leads), [leads]);
  const offerings = useMemo(() => {
    const seen = new Map();
    for (const t of itemsOf(types.data)) { const key = t.offeringKey || t.key; if (key && !seen.has(key)) seen.set(key, { key, name: t.name || key }); }
    return [...seen.values()];
  }, [types.data]);
  const staff = staffRes.data ? itemsOf(staffRes.data) : null;
  const showDeals = ss.can("leads.dealSize");
  const replace = (row) => setData((d) => (d ? { ...d, items: itemsOf(d).map((l) => (idOf(l) === idOf(row) ? { ...l, ...row } : l)) } : d));
  const move = async (id, stage) => {
    const lead = leads.find((l) => idOf(l) === id);
    if (!lead || lead.ssStage === stage) return;
    replace({ ...lead, ssStage: stage });
    try { await ssApi.updateLead(id, { ssStage: stage }); toast.success(`Moved to ${labelIn(LEAD_STAGES, stage)}.`); }
    catch (err) { replace(lead); toast.error(err); }
  };
  const total = (stage) => cols[stage].reduce((n, l) => n + (Number(l.dealSize) || 0), 0);
  return (
    <>
      <PageHeader title="Leads & PR deals" description="Everyone who may buy a feature, a sponsored story or a hub, by stage. Drag a card to move it; open it to follow up." />
      {!ss.can("leads.all") && <Banner className="mb-4" title="Your leads">You see the leads you handle. Deal values are for editors and admins.</Banner>}
      <SearchBox value={q} onChange={setQ} placeholder="Name, company or email" className="mb-4 max-w-sm" />
      <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!leads.length} emptyIcon={KanbanSquare}
        emptyTitle={term ? "No leads match" : "No leads yet"} emptyBody={term ? "Try other words." : "Get featured submissions, profile claims and outreach replies arrive here."}>
        <div className="grid auto-cols-[minmax(230px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
          {LEAD_STAGES.map((st) => (
            <section key={st.value} aria-label={st.label} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag) move(drag, st.value); setDrag(""); }}
              className={`flex min-h-[320px] flex-col gap-2 rounded-xl border p-2.5 ${drag ? "border-dashed border-[#CFCBE0]" : "border-[#E3E0EE]"} bg-[#F6F5FA]`}>
              <header className="flex items-center gap-2 px-1">
                <Badge tone={STAGE_TONE[st.value]}>{st.label}</Badge>
                <span className="text-xs text-ttfc-muted">{cols[st.value].length}</span>
                {showDeals && total(st.value) > 0 && <span className="ml-auto text-xs font-semibold tabular-nums text-[#4A4566]">{money(total(st.value))}</span>}
              </header>
              {cols[st.value].map((l) => (
                <button key={idOf(l)} type="button" draggable onDragStart={() => setDrag(idOf(l))} onDragEnd={() => setDrag("")} onClick={() => setOpen(l)}
                  className={`flex flex-col gap-1 rounded-[10px] border border-[#E3E0EE] bg-white p-2.5 text-left shadow-sm hover:border-[#CFCBE0] ${focusRing}`}>
                  <b className="text-sm text-[#151035]">{nameOf(l)}</b>
                  {(l.companyName || l.company) && <span className="text-xs text-[#4A4566]">{l.companyName || l.company}</span>}
                  <span className="flex flex-wrap gap-1">
                    {l.source && <Badge>{SOURCE[l.source] || l.source}</Badge>}
                    {(l.offeringKeys || []).slice(0, 2).map((k) => <Badge key={k} tone="purple">{offerings.find((o) => o.key === k)?.name || k}</Badge>)}
                  </span>
                  <span className="flex items-center gap-2 text-[11px] text-ttfc-muted">
                    {l.followUpDate && <span className={Date.parse(l.followUpDate) < Date.now() ? "font-semibold text-[#B91C1C]" : ""}>Follow up {shortDate(l.followUpDate)}</span>}
                    {assigneeOf(l) && <span>· {assigneeOf(l)}</span>}
                    {showDeals && l.dealSize ? <span className="ml-auto font-semibold tabular-nums text-[#151035]">{money(l.dealSize)}</span> : null}
                  </span>
                </button>
              ))}
            </section>
          ))}
        </div>
      </ListState>
      {open && <LeadPanel key={idOf(open)} lead={open} offerings={offerings} staff={staff} onClose={() => setOpen(null)} onSaved={(row) => { replace(row); setOpen(null); }} />}
    </>
  );
}

export default function SSLeads() {
  return <SSPage><Leads /></SSPage>;
}
