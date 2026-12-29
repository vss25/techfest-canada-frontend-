import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Mail, MessageSquarePlus, Plus, Search, Trash2 } from "lucide-react";
import { useApi } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { useAdmin } from "../adminContext";
import { useAdminEvent } from "../eventContext";
import {
  Badge, Banner, Button, Card, ConfirmDialog, Drawer, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader, Select,
  StatTile, Switch, TableWrap, Textarea,
} from "../ui";
import { FOLLOW_UP_LABEL, FOLLOW_UP_TONE, STAGE_TONE, addDays, prettyDay, sinceLabel } from "./proposalsShared";

/* Sales › Proposals (Dec 29 2026): every sponsorship / partner proposal sales has sent, where it
   stands, what happened last and when to follow up. Proposals go out from the salesperson's own
   mailbox as attachments, so they're entered here by hand; no file is uploaded (prices never go
   online). The next follow-up is also a task in Today › My work. API: /console/proposals. */

const EMPTY = { organisation: "", contactName: "", contactEmail: "", contactRole: "", title: "", kind: "sponsor", eventKey: "", stage: "sent",
  sentDay: "", sentVia: "email", document: "", value: "", currency: "CAD", ownerId: "", nextFollowUp: "", nextStep: "", notes: "", closedReason: "" };

export default function Proposals() {
  const toast = useToast();
  const { me, isManagement } = useAdmin();
  const { events = [] } = useAdminEvent();
  const [status, setStatus] = useState("open");
  const [owner, setOwner] = useState("");
  const [q, setQ] = useState("");
  const { data, error, reload, setData } = useApi(`/console/proposals?status=${status}${owner ? `&owner=${owner}` : ""}`);
  const [editing, setEditing] = useState(null); // null | "new" | proposal
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState({ kind: "email", text: "", day: "", nextFollowUp: "", nextStep: "" });
  const [logging, setLogging] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [mailing, setMailing] = useState(false);

  const today = data?.today || new Date().toISOString().slice(0, 10);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.items || []).filter((p) => !needle || `${p.organisation} ${p.contactName} ${p.title} ${p.lastAction}`.toLowerCase().includes(needle));
  }, [data, q]);
  const eventName = (key) => events.find((e) => (e.eventKey?.current || e.eventKey) === key)?.name || key;

  const open = (p) => {
    setEditing(p);
    setForm(p === "new" ? { ...EMPTY, ownerId: data?.me || "", sentDay: today } : {
      ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] ?? EMPTY[k]])), value: p.value ?? "",
    });
    setLog({ kind: "email", text: "", day: "", nextFollowUp: "", nextStep: p === "new" ? "" : p.nextStep || "" });
  };
  const close = () => { setEditing(null); setConfirmDelete(false); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const replace = (item) => {
    setData((d) => (d ? { ...d, items: d.items.some((x) => x.id === item.id) ? d.items.map((x) => (x.id === item.id ? item : x)) : [item, ...d.items] } : d));
    if (editing && editing !== "new") setEditing(item);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form };
      if (!data?.canSeeValue) { delete body.value; delete body.currency; }
      if (editing === "new") {
        const out = await api.post("/console/proposals", body);
        toast.success(`Added. ${out.item.nextFollowUp ? `A follow-up on ${prettyDay(out.item.nextFollowUp)} is in My work.` : ""}`);
        close();
      } else {
        const out = await api.patch(`/console/proposals/${editing.id}`, body);
        replace(out.item);
        toast.success("Saved.");
      }
      reload();
    } catch (err) { toast.error(err); } finally { setSaving(false); }
  };

  const addLog = async () => {
    setLogging(true);
    try {
      const body = { kind: log.kind, text: log.text, ...(log.day ? { day: log.day } : {}), nextStep: log.nextStep, ...(log.nextFollowUp ? { nextFollowUp: log.nextFollowUp } : {}) };
      const out = await api.post(`/console/proposals/${editing.id}/log`, body);
      replace(out.item);
      setForm((f) => ({ ...f, nextFollowUp: out.item.nextFollowUp, nextStep: out.item.nextStep }));
      setLog({ kind: "email", text: "", day: "", nextFollowUp: "", nextStep: out.item.nextStep });
      toast.success(`Logged. Next follow-up: ${out.item.nextFollowUp ? prettyDay(out.item.nextFollowUp) : "none"}.`);
      reload();
    } catch (err) { toast.error(err); } finally { setLogging(false); }
  };
  const removeLog = async (l) => {
    try { const out = await api.del(`/console/proposals/${editing.id}/log/${l.id}`); replace(out.item); } catch (err) { toast.error(err); }
  };
  const remove = async () => {
    try { await api.del(`/console/proposals/${editing.id}`); toast.success("Deleted."); close(); reload(); } catch (err) { toast.error(err); }
  };
  const emailMe = async () => {
    setMailing(true);
    try { const out = await api.post("/console/proposals/email-me", {}); toast.success(`Sent ${out.count} follow-up${out.count === 1 ? "" : "s"} to ${out.to}.`); }
    catch (err) { toast.error(err); } finally { setMailing(false); }
  };
  const setReminders = async (on) => {
    try { const out = await api.put("/console/proposals/settings", { emailReminders: on }); setData((d) => ({ ...d, emailReminders: out.emailReminders })); toast.success(on ? "Owners will get follow-up reminders by email." : "Follow-up reminder emails are off."); }
    catch (err) { toast.error(err); }
  };

  const c = data?.counts || {};
  const isNew = editing === "new";
  const ed = !isNew && editing ? editing : null;
  const closing = ["won", "lost"].includes(form.stage);

  return (
    <>
      <PageHeader
        title="Proposals"
        description="Every sponsorship and partner proposal we've sent: where it stands, what happened last and when to follow up. Each next follow-up is also a task in My work."
        actions={<>
          <Button icon={Mail} loading={mailing} onClick={emailMe}>Email me my follow-ups</Button>
          <Button variant="primary" icon={Plus} onClick={() => open("new")} disabled={!data}>Add proposal</Button>
        </>}
      />
      {error && !data ? <ErrorState error={error} onRetry={reload} /> : !data ? <LoadingState /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatTile label="Follow-up overdue" value={c.overdue || 0} tone={c.overdue ? "orange" : "good"} hint={c.overdue ? "needs a nudge" : "all caught up"} />
            <StatTile label="Due today" value={c.today || 0} tone={c.today ? "pink" : "neutral"} />
            <StatTile label="Due this week" value={c.week || 0} tone="neutral" />
            <StatTile label="Open proposals" value={c.open || 0} tone="purple" hint={c.noDate ? `${c.noDate} with no follow-up date` : undefined} />
            <StatTile label="Won" value={c.won || 0} tone="good" hint={c.lost ? `${c.lost} lost` : undefined} />
          </div>

          {data.canSeeValue && (
            <Card className="mb-4 flex flex-col gap-2">
              <Switch checked={!!data.emailReminders} onChange={setReminders} label="Email follow-up reminders to each proposal's owner"
                description="Off: follow-ups show here and in My work only. On: they're also in the owner's morning task email (a week before, the day before, on the day, and when overdue)." />
            </Card>
          )}

          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="relative min-w-[220px] flex-1">
                <span className="sr-only">Search</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A86A0]" aria-hidden="true" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search organisation, contact or what was offered" className="pl-9" />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#4A4566]">Show
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="open">Open</option>
                  <option value="closed">Won and lost</option>
                  <option value="all">All</option>
                </Select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#4A4566]">Owner
                <Select value={owner} onChange={(e) => setOwner(e.target.value)}>
                  <option value="">Everyone</option>
                  <option value="mine">Mine</option>
                  {data.people.filter((p) => p.id !== data.me).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </label>
            </div>
            {!rows.length ? (
              <EmptyState icon={FileText} title={data.items.length ? "Nothing matches" : status === "open" ? "No open proposals" : "Nothing here yet"}
                body={data.items.length ? "Try another search." : "Click Add proposal after sending one, so its follow-up isn't forgotten."} />
            ) : (
              <TableWrap>
                <thead><tr><th>Organisation</th><th>Stage</th><th>Sent</th><th>Last action</th><th>Next follow-up</th>{data.canSeeValue && <th className="text-right">Value</th>}</tr></thead>
                <tbody>
                  {rows.map((p) => (
                    <tr key={p.id} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => open(p)}>
                      <td>
                        <span className="flex flex-col">
                          <button type="button" className="text-left font-bold text-[#151035] hover:underline" onClick={(e) => { e.stopPropagation(); open(p); }}>{p.organisation}</button>
                          <span className="text-xs text-[#6B6688]">{[p.contactName, p.title].filter(Boolean).join(" · ")}</span>
                          {p.eventKey && <span className="text-xs capitalize text-[#8A86A0]">{eventName(p.eventKey)}</span>}
                        </span>
                      </td>
                      <td><Badge tone={STAGE_TONE[p.stage] || "neutral"}>{p.stageLabel}</Badge></td>
                      <td className="whitespace-nowrap text-[13px] text-[#4A4566]">{p.sentDay ? <>{prettyDay(p.sentDay)}<br /><span className="text-xs text-[#8A86A0]">{sinceLabel(p.daysSinceSent)}</span></> : "—"}</td>
                      <td className="max-w-[280px] text-[13px] text-[#4A4566]">{p.lastAction || "—"}{p.lastActionDay && <span className="block text-xs text-[#8A86A0]">{prettyDay(p.lastActionDay)}</span>}</td>
                      <td className="whitespace-nowrap">
                        {p.open ? (
                          <span className="flex flex-col gap-1">
                            <Badge tone={FOLLOW_UP_TONE[p.followUp]}>{p.nextFollowUp ? prettyDay(p.nextFollowUp) : FOLLOW_UP_LABEL.none}</Badge>
                            {p.followUp === "overdue" && <span className="text-xs font-semibold text-[#B91C1C]">Overdue</span>}
                            {p.nextStep && <span className="max-w-[200px] truncate text-xs text-[#6B6688]">{p.nextStep}</span>}
                            <span className="text-xs text-[#8A86A0]">{p.ownerName}</span>
                          </span>
                        ) : <span className="text-xs text-[#8A86A0]">{p.closedReason || "Closed"}</span>}
                      </td>
                      {data.canSeeValue && <td className="whitespace-nowrap text-right text-[13px]">{p.value != null ? `${p.currency} ${Number(p.value).toLocaleString()}` : "—"}</td>}
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
            <span className="text-xs text-[#6B6688]">Send the proposal from your own email as usual, then add it here. When you follow up, open it and click Log it. The next follow-up moves your task in <Link to="/admin/work" className="font-semibold text-[#9D1D63] hover:underline">My work</Link>.</span>
          </Card>
        </>
      )}

      <Drawer open={!!editing} onClose={close} width="max-w-2xl"
        title={isNew ? "Add a proposal" : ed?.organisation}
        description={isNew ? "What you sent, to whom, and when to follow up. Leave the follow-up empty and it's set a week after it was sent." : `${ed?.stageLabel} · owner ${ed?.ownerName || "nobody"}${ed?.createdByName ? ` · added by ${ed.createdByName}` : ""}`}
        footer={<div className="flex w-full items-center gap-2">
          {ed && (isManagement || ed.createdByName === me?.name) && <Button variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>}
          <span className="ml-auto" />
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={save}>{isNew ? "Add proposal" : "Save"}</Button>
        </div>}>
        {editing && (
          <div className="flex flex-col gap-4">
            {ed && ed.open && (
              <Card className="flex flex-col gap-3 border-[#F3C2DD] bg-[#FDF4F9]">
                <b className="text-sm text-[#151035]">Log a follow-up</b>
                <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                  <Field label="What happened">{(id) => (
                    <Select id={id} value={log.kind} onChange={(e) => setLog((l) => ({ ...l, kind: e.target.value }))}>
                      {data.logKinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                    </Select>)}</Field>
                  <Field label="In a sentence">{(id) => <Input id={id} value={log.text} onChange={(e) => setLog((l) => ({ ...l, text: e.target.value }))} placeholder="e.g. Emailed Susan the agreement" />}</Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="When" hint="Empty = today">{(id) => <Input id={id} type="date" max={today} value={log.day} onChange={(e) => setLog((l) => ({ ...l, day: e.target.value }))} />}</Field>
                  <Field label="Next follow-up" hint={`Empty = keep ${ed.nextFollowUp ? prettyDay(ed.nextFollowUp) : "a week from now"}`}>{(id) => <Input id={id} type="date" min={today} value={log.nextFollowUp} onChange={(e) => setLog((l) => ({ ...l, nextFollowUp: e.target.value }))} />}</Field>
                  <Field label="Next step">{(id) => <Input id={id} value={log.nextStep} onChange={(e) => setLog((l) => ({ ...l, nextStep: e.target.value }))} placeholder="e.g. Chase signature" />}</Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[3, 7, 14].map((n) => <Button key={n} size="sm" variant="ghost" onClick={() => setLog((l) => ({ ...l, nextFollowUp: addDays(today, n) }))}>In {n} days</Button>)}
                  <Button size="sm" variant="primary" icon={MessageSquarePlus} className="ml-auto" loading={logging} disabled={!log.text.trim()} onClick={addLog}>Log it</Button>
                </div>
              </Card>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Organisation" required>{(id) => <Input id={id} value={form.organisation} onChange={set("organisation")} />}</Field>
              <Field label="What was offered" hint="e.g. Seller Seat, Vancouver, 30 March">{(id) => <Input id={id} value={form.title} onChange={set("title")} />}</Field>
              <Field label="Contact">{(id) => <Input id={id} value={form.contactName} onChange={set("contactName")} />}</Field>
              <Field label="Their role">{(id) => <Input id={id} value={form.contactRole} onChange={set("contactRole")} />}</Field>
              <Field label="Their email">{(id) => <Input id={id} type="email" value={form.contactEmail} onChange={set("contactEmail")} />}</Field>
              <Field label="Kind">{(id) => <Select id={id} value={form.kind} onChange={set("kind")}>{data.kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</Select>}</Field>
              <Field label="Event">{(id) => (
                <Select id={id} value={form.eventKey} onChange={set("eventKey")}>
                  <option value="">Not one event (e.g. the national tour)</option>
                  {events.map((e) => { const k = e.eventKey?.current || e.eventKey; return <option key={k} value={k}>{e.name}</option>; })}
                </Select>)}</Field>
              <Field label="Owner" hint="Gets the follow-up task">{(id) => <Select id={id} value={form.ownerId} onChange={set("ownerId")}>{data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
              <Field label="Stage">{(id) => <Select id={id} value={form.stage} onChange={set("stage")}>{data.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</Select>}</Field>
              <Field label="Sent on">{(id) => <Input id={id} type="date" max={today} value={form.sentDay} onChange={set("sentDay")} />}</Field>
              <Field label="Sent by">{(id) => <Select id={id} value={form.sentVia} onChange={set("sentVia")}>{data.vias.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}</Select>}</Field>
              <Field label="File name" hint="For reference only. The file isn't uploaded.">{(id) => <Input id={id} value={form.document} onChange={set("document")} placeholder="TTFC 2027 Vancouver Partner Deck.pdf" />}</Field>
              {!closing && <Field label="Next follow-up">{(id) => <Input id={id} type="date" value={form.nextFollowUp} onChange={set("nextFollowUp")} />}</Field>}
              {!closing && <Field label="Next step">{(id) => <Input id={id} value={form.nextStep} onChange={set("nextStep")} placeholder="e.g. Chase for a reply" />}</Field>}
              {closing && <Field label={form.stage === "won" ? "How it was won" : "Why it was lost"} className="sm:col-span-2">{(id) => <Input id={id} value={form.closedReason} onChange={set("closedReason")} />}</Field>}
              {data.canSeeValue && <Field label="Value" hint="Management only">{(id) => (
                <span className="flex gap-2">
                  <Select value={form.currency} onChange={set("currency")} aria-label="Currency" className="w-24">{["CAD", "USD", "INR"].map((cur) => <option key={cur}>{cur}</option>)}</Select>
                  <Input id={id} inputMode="numeric" value={form.value} onChange={set("value")} placeholder="25000" />
                </span>)}</Field>}
            </div>
            <Field label="Notes">{(id) => <Textarea id={id} rows={3} value={form.notes} onChange={set("notes")} />}</Field>
            {isNew && <Banner tone="info" title="Never paste prices or the deck itself into the website">This is private to staff. Values are seen by management only.</Banner>}

            {ed && ed.log?.length > 0 && (
              <div className="flex flex-col gap-2">
                <b className="text-sm text-[#151035]">History</b>
                <ul className="flex flex-col gap-1.5">
                  {ed.log.map((l) => (
                    <li key={l.id} className="flex items-start gap-2 rounded-[10px] border border-[#E3E0EE] bg-white px-3 py-2 text-[13px]">
                      <span className="w-20 shrink-0 text-xs text-[#8A86A0]">{prettyDay(l.day)}</span>
                      <span className="flex-1 text-[#151035]">{l.text}<span className="block text-xs text-[#8A86A0]">{l.byName}</span></span>
                      {["email", "call", "meeting", "reply", "note"].includes(l.kind) && (isManagement || l.byName === me?.name) && (
                        <button type="button" className="text-xs text-[#8A86A0] hover:text-[#B91C1C]" onClick={() => removeLog(l)} aria-label="Remove this entry">Remove</button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={remove} tone="danger"
        title={`Delete the proposal to ${ed?.organisation || ""}?`} confirmLabel="Delete"
        body="Its history and its open follow-up task go too. To keep a record, set the stage to Lost instead." />
    </>
  );
}
