import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlarmClock, BellRing, Building2, CheckSquare, Mail, MessageSquarePlus, Plus, RotateCcw, Search, Square, Trash2, X,
} from "lucide-react";
import { useApi } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { useAdmin } from "../adminContext";
import { useAdminEvent } from "../eventContext";
import {
  Badge, Banner, Button, Card, ConfirmDialog, Drawer, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader, Select,
  StatTile, Switch, TableWrap, Tabs, Textarea,
} from "../ui";
import { CHANNEL_LABEL, FOLLOW_UP_LABEL, FOLLOW_UP_TONE, STAGE_TONE, addDays, askLine, prettyDay, sinceLabel } from "./proposalsShared";

/* Sales › Prospects (Dec 30 2026; it replaces Sales › Proposals, whose link now opens this page).
   One row per company the team talks to and everything it asked for (a proposal, deck, intro,
   pricing, MOU…), so it's quick to see: who the prospect is, what they asked for, who has to do it,
   what it should include, whether it was sent, and whether we've chased them. Every open ask is a
   task in My work, and its owner is nudged every 2 days once it's due, until someone acts, it's
   closed, or it's snoozed. Management sees every prospect, every ask and the nudge log; other staff
   see their own asks. Nothing here is public and no file is uploaded (prices never go online).
   API: /console/prospects (companies, nudge log) and /console/proposals (the asks). */

const EMPTY_ASK = { organisation: "", prospectId: "", askType: "proposal", contactName: "", contactEmail: "", contactRole: "", title: "",
  kind: "sponsor", eventKey: "", stage: "requested", sentDay: "", sentVia: "email", document: "", value: "", currency: "CAD", ownerId: "",
  nextFollowUp: "", nextStep: "", notes: "", checklist: [] };
const EMPTY_PROSPECT = { name: "", domains: "", aliases: "", notes: "", relationshipOwnerId: "", people: [] };

export default function Prospects() {
  const { isManagement } = useAdmin();
  const [tab, setTab] = useState("prospects");
  return (
    <>
      {isManagement && (
        <Tabs label="Prospects views" value={tab} onChange={setTab}
          tabs={[{ key: "prospects", label: "Prospects" }, { key: "nudges", label: "Nudges sent" }]} />
      )}
      {tab === "nudges" && isManagement ? <NudgeLog /> : <ProspectList />}
    </>
  );
}

function ProspectList() {
  const toast = useToast();
  const { me, isManagement } = useAdmin();
  const { events = [] } = useAdminEvent();
  const [params, setParams] = useSearchParams();
  const f = {
    status: params.get("status") || "open", owner: params.get("owner") || "", stage: params.get("stage") || "",
    askType: params.get("askType") || "", source: params.get("source") || "", eventKey: params.get("eventKey") || "",
  };
  const setFilter = (k) => (e) => {
    const next = new URLSearchParams(params);
    if (e.target.value) next.set(k, e.target.value); else next.delete(k);
    setParams(next, { replace: true });
  };
  const qs = Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  const { data, error, reload, setData } = useApi(`/console/prospects${qs ? `?${qs}` : ""}`);
  const [q, setQ] = useState("");
  const [ask, setAsk] = useState(null);           // null | { mode: "new", prospect? } | ask
  const [prospect, setProspect] = useState(null); // null | "new" | prospect
  const [mailing, setMailing] = useState(false);

  const today = data?.today || new Date().toISOString().slice(0, 10);
  const eventName = (key) => events.find((e) => (e.eventKey?.current || e.eventKey) === key)?.name || key;
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return data?.items || [];
    return (data?.items || []).filter((p) => [p.name, ...p.aliases, ...p.domains, ...p.people.flatMap((x) => [x.name, x.email]),
      ...p.asks.flatMap((a) => [a.title, a.contactName, a.ownerName, a.askTypeLabel])].join(" ").toLowerCase().includes(needle));
  }, [data, q]);

  const emailMe = async () => {
    setMailing(true);
    try { const out = await api.post("/console/proposals/email-me", {}); toast.success(`Sent ${out.count} follow-up${out.count === 1 ? "" : "s"} to ${out.to}.`); }
    catch (err) { toast.error(err); } finally { setMailing(false); }
  };
  const setReminders = async (on) => {
    try {
      const out = await api.put("/console/proposals/settings", { emailReminders: on });
      setData((d) => ({ ...d, emailReminders: out.emailReminders }));
      toast.success(on ? "Owners will also get their nudges by email." : "Nudge emails are off.");
    } catch (err) { toast.error(err); }
  };
  /** An ask changed in the drawer: put it back in its prospect, and keep the drawer on it. */
  const replaceAsk = (item) => {
    setData((d) => (d ? { ...d, items: d.items.map((p) => (p.id === item.prospectId
      ? { ...p, asks: p.asks.some((a) => a.id === item.id) ? p.asks.map((a) => (a.id === item.id ? item : a)) : [item, ...p.asks] } : p)) } : d));
    setAsk((cur) => (cur && cur.id === item.id ? item : cur));
  };

  const c = data?.counts || {};
  return (
    <>
      <PageHeader
        title="Prospects"
        description="Every company we're talking to and what they asked for: who has to do it, what it should include, whether it was sent and whether we've chased them. Each open ask is a task in My work, nudged every 2 days once it's due."
        actions={<>
          <Button icon={Mail} loading={mailing} onClick={emailMe}>Email me my follow-ups</Button>
          <Button icon={Building2} onClick={() => setProspect("new")} disabled={!data}>Add prospect</Button>
          <Button variant="primary" icon={Plus} onClick={() => setAsk({ mode: "new" })} disabled={!data}>Add an ask</Button>
        </>}
      />
      {error && !data ? <ErrorState error={error} onRetry={reload} /> : !data ? <LoadingState /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
            <StatTile label="Overdue" value={c.overdue || 0} tone={c.overdue ? "orange" : "good"} hint={c.overdue ? "being nudged" : "all caught up"} />
            <StatTile label="Due today" value={c.today || 0} tone={c.today ? "pink" : "neutral"} />
            <StatTile label="Due this week" value={c.week || 0} tone="neutral" />
            <StatTile label="Open asks" value={c.open || 0} tone="purple" hint={`${c.prospects || 0} prospect${c.prospects === 1 ? "" : "s"} shown`} />
            {data.isManagement && <StatTile label="Nobody yet" value={c.noOwner || 0} tone={c.noOwner ? "orange" : "neutral"} hint="open asks with no owner" />}
            <StatTile label="Snoozed" value={c.snoozed || 0} tone="neutral" hint={c.won ? `${c.won} won` : undefined} />
          </div>

          {data.canSeeValue && (
            <Card className="mb-4 flex flex-col gap-2">
              <Switch checked={!!data.emailReminders} onChange={setReminders} label="Email nudges to each ask's owner"
                description="Off: nudges show in the owner's My work and on Today only. On: they also get one email on each nudge day (the day it's due, then every 2 days)." />
            </Card>
          )}

          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="relative min-w-[220px] flex-1">
                <span className="sr-only">Search</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A86A0]" aria-hidden="true" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, person or what they asked for" className="pl-9" />
              </label>
              <Filter label="Show" value={f.status} onChange={setFilter("status")}>
                <option value="open">Open</option><option value="closed">Closed</option><option value="all">All</option>
              </Filter>
              {data.isManagement && (
                <Filter label="Owner" value={f.owner} onChange={setFilter("owner")}>
                  <option value="">Everyone</option><option value="mine">Mine</option><option value="none">Nobody yet</option>
                  {data.people.filter((p) => p.id !== data.me).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Filter>
              )}
              <Filter label="Stage" value={f.stage} onChange={setFilter("stage")}>
                <option value="">Any</option>{data.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Filter>
              <Filter label="Asked for" value={f.askType} onChange={setFilter("askType")}>
                <option value="">Anything</option>{data.askTypes.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Filter>
              <Filter label="Source" value={f.source} onChange={setFilter("source")}>
                <option value="">Any</option>{data.sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Filter>
              <Filter label="Event" value={f.eventKey} onChange={setFilter("eventKey")}>
                <option value="">Any</option>
                {events.map((e) => { const k = e.eventKey?.current || e.eventKey; return <option key={k} value={k}>{e.name}</option>; })}
              </Filter>
            </div>

            {!rows.length ? (
              <EmptyState icon={Building2} title={data.items.length ? "Nothing matches" : "No prospects here"}
                body={data.items.length ? "Try another search." : "Add a prospect, or add an ask when someone asks for a proposal, deck or intro."} />
            ) : (
              <ul className="flex flex-col gap-3">
                {rows.map((p) => (
                  <li key={p.id} className="rounded-[14px] border border-[#E3E0EE] bg-white">
                    <div className="flex flex-wrap items-start gap-3 border-b border-[#F0EEF6] px-4 py-3">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <button type="button" className="text-left text-[15px] font-bold text-[#151035] hover:underline" onClick={() => setProspect(p)}>{p.name}</button>
                        <span className="text-xs text-[#6B6688]">
                          {[p.people.map((x) => x.name || x.email).filter(Boolean).slice(0, 3).join(", "), p.eventKeys.map(eventName).join(", ")].filter(Boolean).join(" · ") || "No people added yet"}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 text-xs text-[#6B6688]">
                        {p.openAsks ? `${p.openAsks} open` : "Nothing open"}{p.owners.length ? ` · ${p.owners.join(", ")}` : ""}
                      </span>
                      <Button size="sm" variant="ghost" icon={Plus} onClick={() => setAsk({ mode: "new", prospect: p })}>Add an ask</Button>
                    </div>
                    {p.asks.length ? (
                      <TableWrap className="rounded-none border-0">
                        <thead><tr><th>Asked for</th><th>Who</th><th>Stage</th><th>Includes</th><th>Sent · chased</th><th>Last action</th><th>Next nudge</th></tr></thead>
                        <tbody>
                          {p.asks.map((a) => (
                            <tr key={a.id} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => setAsk(a)}>
                              <td>
                                <button type="button" className="text-left font-semibold text-[#151035] hover:underline" onClick={(e) => { e.stopPropagation(); setAsk(a); }}>{askLine(a)}</button>
                                {a.source !== "manual" && <span className="block text-xs text-[#8A86A0]">from {data.sources.find((s) => s.key === a.source)?.label.toLowerCase() || a.source}</span>}
                              </td>
                              <td className="text-[13px]">{a.ownerName || <b className="text-[#B45309]">Nobody yet</b>}</td>
                              <td><Badge tone={STAGE_TONE[a.stage] || "neutral"}>{a.stageLabel}</Badge>
                                {a.open && a.waitingOn && <span className="block text-xs text-[#8A86A0]">{a.waitingOn === "us" ? "Our move" : "Their move"}</span>}</td>
                              <td className="whitespace-nowrap text-[13px]">{a.checklistTotal ? `${a.checklistDone}/${a.checklistTotal}` : "—"}</td>
                              <td className="whitespace-nowrap text-[13px] text-[#4A4566]">
                                {a.sentDay ? <>{prettyDay(a.sentDay)} <span className="text-xs text-[#8A86A0]">{sinceLabel(a.daysSinceSent)}</span></> : "Not sent"}
                                <span className="block text-xs text-[#8A86A0]">{a.sentDay ? (a.chased.count ? `Chased ${a.chased.count}× · last ${prettyDay(a.chased.lastDay)}` : "Not chased yet") : ""}</span>
                              </td>
                              <td className="max-w-[240px] text-[13px] text-[#4A4566]">{a.lastAction || "—"}{a.lastActionDay && <span className="block text-xs text-[#8A86A0]">{prettyDay(a.lastActionDay)}</span>}</td>
                              <td className="whitespace-nowrap">
                                {a.open ? (
                                  <span className="flex flex-col gap-1">
                                    <Badge tone={FOLLOW_UP_TONE[a.followUp]}>{a.followUp === "snoozed" ? `Snoozed to ${prettyDay(a.snoozedUntil)}` : a.nextFollowUp ? prettyDay(a.nextFollowUp) : FOLLOW_UP_LABEL.none}</Badge>
                                    {a.nudgeCount > 0 && <span className="text-xs font-semibold text-[#B91C1C]">Nudged {a.nudgeCount}×</span>}
                                    {a.nextStep && <span className="max-w-[200px] truncate text-xs text-[#6B6688]">{a.nextStep}</span>}
                                  </span>
                                ) : <span className="text-xs text-[#8A86A0]">{a.closedReason || "Closed"}</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </TableWrap>
                    ) : <p className="px-4 py-3 text-[13px] text-[#6B6688]">No asks{f.status === "open" ? " open" : ""}.</p>}
                  </li>
                ))}
              </ul>
            )}
            <span className="text-xs text-[#6B6688]">Send things from your own email as usual. When you follow up, open the ask and log it: the next nudge moves 2 days on, and your task in <Link to="/admin/work" className="font-semibold text-[#9D1D63] hover:underline">My work</Link> moves with it.</span>
          </Card>
        </>
      )}

      {ask && data && (
        <AskDrawer key={ask.id || "new"} ask={ask} data={data} today={today} events={events} me={me} isManagement={isManagement}
          prospects={data.items} onClose={() => setAsk(null)} onChanged={(item) => { replaceAsk(item); reload(); }} onRemoved={() => { setAsk(null); reload(); }} />
      )}
      {prospect && data && (
        <ProspectDrawer key={prospect.id || "new"} prospect={prospect} data={data} isManagement={isManagement}
          onClose={() => setProspect(null)} onSaved={() => { setProspect(null); reload(); }} />
      )}
    </>
  );
}

function Filter({ label, value, onChange, children }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-[#4A4566]">{label}
      <Select value={value} onChange={onChange}>{children}</Select>
    </label>
  );
}

/* ---------------- One ask: log an action, snooze, close or reopen, its checklist and history ---------------- */

function AskDrawer({ ask, data, today, events, me, isManagement, prospects, onClose, onChanged, onRemoved }) {
  const toast = useToast();
  const isNew = ask.mode === "new";
  const ed = isNew ? null : ask;
  const [form, setForm] = useState(() => (isNew
    ? { ...EMPTY_ASK, ownerId: data.me, organisation: ask.prospect?.name || "", prospectId: ask.prospect?.id || "" }
    : { ...EMPTY_ASK, ...Object.fromEntries(Object.keys(EMPTY_ASK).map((k) => [k, ask[k] ?? EMPTY_ASK[k]])), ownerId: ask.ownerId || "none", value: ask.value ?? "" }));
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState({ kind: "email", text: "", day: "", nextFollowUp: "", nextStep: ed?.nextStep || "" });
  const [logging, setLogging] = useState(false);
  const [snooze, setSnooze] = useState(addDays(today, 7));
  const [closeAs, setCloseAs] = useState({ stage: "won", reason: "" });
  const [newCheck, setNewCheck] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState("");
  const set = (k) => (e) => setForm((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const notSent = ["requested", "draft"].includes(form.stage);

  const run = async (what, fn) => {
    setBusy(what);
    try { const out = await fn(); if (out?.item) { onChanged(out.item); return out.item; } } catch (err) { toast.error(err); } finally { setBusy(""); }
    return null;
  };
  const body = () => {
    const b = { ...form, checklist: form.checklist.map((c) => ({ id: c.id, text: c.text, source: c.source, done: c.done })) };
    if (!data.canSeeValue) { delete b.value; delete b.currency; }
    if (!b.prospectId) delete b.prospectId;
    if (!isNew) { delete b.stage; delete b.prospectId; }  // stage moves through Log / Close / Reopen
    return b;
  };
  const save = async () => {
    setSaving(true);
    try {
      if (isNew) {
        const out = await api.post("/console/proposals", body());
        toast.success(`Added.${out.item.nextFollowUp && out.item.ownerName ? ` ${out.item.ownerName.split(" ")[0]}'s next nudge: ${prettyDay(out.item.nextFollowUp)}.` : ""}`);
        onChanged(out.item);
        onClose();
      } else {
        const out = await api.patch(`/console/proposals/${ed.id}`, body());
        onChanged(out.item);
        toast.success("Saved.");
      }
    } catch (err) { toast.error(err); } finally { setSaving(false); }
  };
  const addLog = async () => {
    setLogging(true);
    try {
      const out = await api.post(`/console/proposals/${ed.id}/log`, {
        kind: log.kind, text: log.text, ...(log.day ? { day: log.day } : {}), nextStep: log.nextStep, ...(log.nextFollowUp ? { nextFollowUp: log.nextFollowUp } : {}),
      });
      onChanged(out.item);
      setForm((x) => ({ ...x, nextFollowUp: out.item.nextFollowUp, nextStep: out.item.nextStep }));
      setLog({ kind: "email", text: "", day: "", nextFollowUp: "", nextStep: out.item.nextStep });
      toast.success(`Logged. Next nudge: ${out.item.nextFollowUp ? prettyDay(out.item.nextFollowUp) : "none"}.`);
    } catch (err) { toast.error(err); } finally { setLogging(false); }
  };
  const moveTo = (stage) => run("stage", () => api.patch(`/console/proposals/${ed.id}`, { stage }));
  const toggleCheck = (i) => setForm((x) => ({ ...x, checklist: x.checklist.map((c, j) => (j === i ? { ...c, done: !c.done } : c)) }));
  const addCheck = () => {
    if (!newCheck.trim()) return;
    setForm((x) => ({ ...x, checklist: [...x.checklist, { text: newCheck.trim(), source: "manual", done: false }] }));
    setNewCheck("");
  };

  const openStages = data.stages.filter((s) => !data.closeStages.some((c) => c.key === s.key));
  return (
    <>
      <Drawer open onClose={onClose} width="max-w-2xl"
        title={isNew ? "Add an ask" : `${ed.askTypeLabel}: ${ed.organisation}`}
        description={isNew ? "What a prospect asked for, who has to do it and what it should include. Its owner is nudged every 2 days once it's due." : `${ed.stageLabel} · owner ${ed.ownerName || "nobody yet"}${ed.createdByName ? ` · added by ${ed.createdByName}` : ""}`}
        footer={<div className="flex w-full items-center gap-2">
          {ed && (isManagement || ed.createdByName === me?.name) && <Button variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>}
          <span className="ml-auto" />
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" loading={saving} onClick={save}>{isNew ? "Add" : "Save"}</Button>
        </div>}>
        <div className="flex flex-col gap-4">
          {ed && ed.open && (
            <Card className="flex flex-col gap-3 border-[#F3C2DD] bg-[#FDF4F9]">
              <b className="text-sm text-[#151035]">Log an action</b>
              <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                <Field label="What happened">{(id) => (
                  <Select id={id} value={log.kind} onChange={(e) => setLog((l) => ({ ...l, kind: e.target.value }))}>
                    {data.logKinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                  </Select>)}</Field>
                <Field label="In a sentence">{(id) => <Input id={id} value={log.text} onChange={(e) => setLog((l) => ({ ...l, text: e.target.value }))} placeholder="e.g. Emailed Susan the agreement" />}</Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="When" hint="Empty = today">{(id) => <Input id={id} type="date" max={today} value={log.day} onChange={(e) => setLog((l) => ({ ...l, day: e.target.value }))} />}</Field>
                <Field label="Next nudge" hint="Empty = 2 days after">{(id) => <Input id={id} type="date" min={today} value={log.nextFollowUp} onChange={(e) => setLog((l) => ({ ...l, nextFollowUp: e.target.value }))} />}</Field>
                <Field label="Next step">{(id) => <Input id={id} value={log.nextStep} onChange={(e) => setLog((l) => ({ ...l, nextStep: e.target.value }))} placeholder="e.g. Chase signature" />}</Field>
              </div>
              <div className="flex flex-wrap gap-2">
                {[2, 7, 14].map((n) => <Button key={n} size="sm" variant="ghost" onClick={() => setLog((l) => ({ ...l, nextFollowUp: addDays(today, n) }))}>In {n} days</Button>)}
                <Button size="sm" variant="primary" icon={MessageSquarePlus} className="ml-auto" loading={logging} disabled={!log.text.trim()} onClick={addLog}>Log it</Button>
              </div>
              {ed.stage !== "sent" && notSent && (
                <span className="text-xs text-[#6B6688]">Sent it? <button type="button" className="font-semibold text-[#9D1D63] hover:underline" onClick={() => moveTo("sent")}>Mark it sent</button> and the nudges wait 2 days for their reply.</span>
              )}
            </Card>
          )}

          {ed && ed.open && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Card className="flex flex-col gap-2">
                <b className="flex items-center gap-1.5 text-sm text-[#151035]"><AlarmClock className="h-4 w-4" aria-hidden="true" />Snooze</b>
                {ed.followUp === "snoozed" ? (
                  <>
                    <span className="text-[13px] text-[#4A4566]">No nudges until {prettyDay(ed.snoozedUntil)}.</span>
                    <Button size="sm" loading={busy === "snooze"} onClick={() => run("snooze", () => api.post(`/console/proposals/${ed.id}/snooze`, { until: "" }))}>Wake it now</Button>
                  </>
                ) : (
                  <span className="flex gap-2">
                    <Input type="date" min={addDays(today, 1)} value={snooze} onChange={(e) => setSnooze(e.target.value)} aria-label="Snooze until" />
                    <Button size="sm" loading={busy === "snooze"} onClick={() => run("snooze", () => api.post(`/console/proposals/${ed.id}/snooze`, { until: snooze }))}>Snooze</Button>
                  </span>
                )}
              </Card>
              <Card className="flex flex-col gap-2">
                <b className="text-sm text-[#151035]">Close it</b>
                <span className="flex gap-2">
                  <Select value={closeAs.stage} onChange={(e) => setCloseAs((x) => ({ ...x, stage: e.target.value }))} aria-label="Why it's closed">
                    {data.closeStages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </Select>
                  <Button size="sm" loading={busy === "close"} onClick={() => run("close", () => api.post(`/console/proposals/${ed.id}/close`, closeAs))}>Close</Button>
                </span>
                <Input value={closeAs.reason} onChange={(e) => setCloseAs((x) => ({ ...x, reason: e.target.value }))} placeholder="A note (optional)" aria-label="Note" />
              </Card>
            </div>
          )}
          {ed && !ed.open && (
            <Banner tone="info" title={`Closed: ${ed.stageLabel}`} action={<Button size="sm" icon={RotateCcw} loading={busy === "reopen"} onClick={() => run("reopen", () => api.post(`/console/proposals/${ed.id}/reopen`, {}))}>Reopen</Button>}>
              {ed.closedReason || "No more nudges."}
            </Banner>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {isNew && (
              <Field label="Prospect" required hint={form.prospectId ? undefined : "A new name adds a new prospect"}>{(id) => (
                <span className="flex flex-col gap-2">
                  <Select id={id} value={form.prospectId} onChange={(e) => {
                    const pr = prospects.find((x) => x.id === e.target.value);
                    setForm((x) => ({ ...x, prospectId: e.target.value, organisation: pr ? pr.name : "" }));
                  }}>
                    <option value="">A new company…</option>
                    {prospects.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                  </Select>
                  {!form.prospectId && <Input value={form.organisation} onChange={set("organisation")} placeholder="Company name" aria-label="Company name" />}
                </span>)}</Field>
            )}
            <Field label="They asked for">{(id) => <Select id={id} value={form.askType} onChange={set("askType")}>{data.askTypes.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</Select>}</Field>
            <Field label="What exactly" hint="e.g. Seller Seat, Vancouver, 30 March">{(id) => <Input id={id} value={form.title} onChange={set("title")} />}</Field>
            <Field label="Who has to do it" hint="Gets the task and the nudges">{(id) => (
              <Select id={id} value={form.ownerId} onChange={set("ownerId")}>
                <option value="none">Nobody yet</option>
                {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>)}</Field>
            {isNew ? (
              <Field label="Stage">{(id) => <Select id={id} value={form.stage} onChange={set("stage")}>{openStages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</Select>}</Field>
            ) : ed.open && (
              <Field label="Stage" hint="Moving it counts as an action">{(id) => (
                <Select id={id} value={ed.stage} onChange={(e) => moveTo(e.target.value)} disabled={busy === "stage"}>
                  {openStages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </Select>)}</Field>
            )}
            <Field label="Contact">{(id) => <Input id={id} value={form.contactName} onChange={set("contactName")} />}</Field>
            <Field label="Their email">{(id) => <Input id={id} type="email" value={form.contactEmail} onChange={set("contactEmail")} />}</Field>
            <Field label="Event">{(id) => (
              <Select id={id} value={form.eventKey} onChange={set("eventKey")}>
                <option value="">Not one event (e.g. the national tour)</option>
                {events.map((e) => { const k = e.eventKey?.current || e.eventKey; return <option key={k} value={k}>{e.name}</option>; })}
              </Select>)}</Field>
            <Field label="Kind of deal">{(id) => <Select id={id} value={form.kind} onChange={set("kind")}>{data.kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</Select>}</Field>
            {!notSent && <Field label="Sent on">{(id) => <Input id={id} type="date" max={today} value={form.sentDay} onChange={set("sentDay")} />}</Field>}
            {!notSent && <Field label="Sent by">{(id) => <Select id={id} value={form.sentVia} onChange={set("sentVia")}>{data.vias.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}</Select>}</Field>}
            {(isNew || ed.open) && <Field label="Next nudge" hint="Empty = 2 days from now">{(id) => <Input id={id} type="date" min={today} value={form.nextFollowUp} onChange={set("nextFollowUp")} />}</Field>}
            {(isNew || ed.open) && <Field label="Next step">{(id) => <Input id={id} value={form.nextStep} onChange={set("nextStep")} placeholder="e.g. Send the deck" />}</Field>}
            <Field label="File name" hint="For reference only. The file isn't uploaded.">{(id) => <Input id={id} value={form.document} onChange={set("document")} placeholder="TTFC 2027 Vancouver Partner Deck.pdf" />}</Field>
            {data.canSeeValue && <Field label="Value" hint="Management only">{(id) => (
              <span className="flex gap-2">
                <Select value={form.currency} onChange={set("currency")} aria-label="Currency" className="w-24">{["CAD", "USD", "INR"].map((cur) => <option key={cur}>{cur}</option>)}</Select>
                <Input id={id} inputMode="numeric" value={form.value} onChange={set("value")} placeholder="25000" />
              </span>)}</Field>}
          </div>

          <div className="flex flex-col gap-2">
            <b className="text-sm text-[#151035]">What it should include</b>
            {form.checklist.length > 0 && (
              <ul className="flex flex-col gap-1">
                {form.checklist.map((c, i) => (
                  <li key={c.id || `new-${i}`} className="flex items-center gap-2 text-[13px]">
                    <button type="button" onClick={() => toggleCheck(i)} aria-label={c.done ? "Mark not done" : "Mark done"} className="text-[#9D1D63]">
                      {c.done ? <CheckSquare className="h-4 w-4" aria-hidden="true" /> : <Square className="h-4 w-4" aria-hidden="true" />}
                    </button>
                    <span className={c.done ? "flex-1 text-[#8A86A0] line-through" : "flex-1 text-[#151035]"}>{c.text}</span>
                    {c.source !== "manual" && <Badge tone="neutral">from {c.source}</Badge>}
                    <button type="button" aria-label="Remove" className="text-[#8A86A0] hover:text-[#B91C1C]" onClick={() => setForm((x) => ({ ...x, checklist: x.checklist.filter((_, j) => j !== i) }))}><X className="h-4 w-4" aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            )}
            <span className="flex gap-2">
              <Input value={newCheck} onChange={(e) => setNewCheck(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCheck(); } }}
                placeholder="e.g. Two speaking slots and a booth" aria-label="Add something it should include" />
              <Button size="sm" onClick={addCheck} disabled={!newCheck.trim()}>Add</Button>
            </span>
            {!isNew && <span className="text-xs text-[#8A86A0]">Click Save to keep checklist changes.</span>}
          </div>
          <Field label="Notes">{(id) => <Textarea id={id} rows={3} value={form.notes} onChange={set("notes")} />}</Field>
          {isNew && <Banner tone="info" title="Never paste prices or the deck itself in here">This is private to staff. Values are seen by management only.</Banner>}

          {ed && ed.log?.length > 0 && (
            <div className="flex flex-col gap-2">
              <b className="text-sm text-[#151035]">History</b>
              <ul className="flex flex-col gap-1.5">
                {ed.log.map((l) => (
                  <li key={l.id} className={`flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[13px] ${l.kind === "nudge" ? "border-[#F3C2DD] bg-[#FDF4F9]" : "border-[#E3E0EE] bg-white"}`}>
                    <span className="w-20 shrink-0 text-xs text-[#8A86A0]">{prettyDay(l.day)}</span>
                    <span className="flex-1 text-[#151035]">
                      {l.kind === "nudge" && <BellRing className="mr-1 inline h-3.5 w-3.5 text-[#D6308C]" aria-hidden="true" />}
                      {l.text}
                      <span className="block text-xs text-[#8A86A0]">{l.kind === "nudge" ? `To ${l.toName} · ${(l.channels || []).map((c) => CHANNEL_LABEL[c] || c).join(", ")}` : l.byName}</span>
                    </span>
                    {["email", "call", "meeting", "reply", "note"].includes(l.kind) && (isManagement || l.byName === me?.name) && (
                      <button type="button" className="text-xs text-[#8A86A0] hover:text-[#B91C1C]" aria-label="Remove this entry"
                        onClick={() => run("log", () => api.del(`/console/proposals/${ed.id}/log/${l.id}`))}>Remove</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Drawer>
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} tone="danger" confirmLabel="Delete"
        onConfirm={async () => { try { await api.del(`/console/proposals/${ed.id}`); toast.success("Deleted."); onRemoved(); } catch (err) { toast.error(err); } }}
        title={`Delete this ${ed?.askTypeLabel?.toLowerCase() || "ask"} for ${ed?.organisation || ""}?`}
        body="Its history and its open task go too. To keep a record, close it instead." />
    </>
  );
}

/* ---------------- A prospect: the company, its people, who looks after it ---------------- */

function ProspectDrawer({ prospect, data, isManagement, onClose, onSaved }) {
  const toast = useToast();
  const isNew = prospect === "new";
  const [form, setForm] = useState(() => (isNew ? EMPTY_PROSPECT : {
    name: prospect.name, domains: prospect.domains.join(", "), aliases: prospect.aliases.join(", "), notes: prospect.notes,
    relationshipOwnerId: prospect.relationshipOwnerId, people: prospect.people,
  }));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setForm((x) => ({ ...x, [k]: e.target.value }));
  const setPerson = (i, k) => (e) => setForm((x) => ({ ...x, people: x.people.map((p, j) => (j === i ? { ...p, [k]: e.target.value } : p)) }));
  const save = async () => {
    setSaving(true);
    try {
      if (isNew) await api.post("/console/prospects", form);
      else await api.patch(`/console/prospects/${prospect.id}`, form);
      toast.success(isNew ? "Prospect added." : "Saved.");
      onSaved();
    } catch (err) { toast.error(err); } finally { setSaving(false); }
  };
  return (
    <>
      <Drawer open onClose={onClose} width="max-w-xl" title={isNew ? "Add a prospect" : prospect.name}
        description="The company, the people we talk to there, and who looks after the relationship."
        footer={<div className="flex w-full items-center gap-2">
          {!isNew && isManagement && !prospect.asks.length && <Button variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>}
          <span className="ml-auto" />
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={save}>{isNew ? "Add prospect" : "Save"}</Button>
        </div>}>
        <div className="flex flex-col gap-3">
          <Field label="Company" required>{(id) => <Input id={id} value={form.name} onChange={set("name")} />}</Field>
          <Field label="Their web or email domains" hint="e.g. dwavesys.com, used later to match their emails and meetings">{(id) => <Input id={id} value={form.domains} onChange={set("domains")} />}</Field>
          <Field label="Also known as" hint="Other names, separated by commas">{(id) => <Input id={id} value={form.aliases} onChange={set("aliases")} />}</Field>
          <Field label="Looks after them">{(id) => (
            <Select id={id} value={form.relationshipOwnerId} onChange={set("relationshipOwnerId")}>
              <option value="">Nobody in particular</option>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>)}</Field>
          <div className="flex flex-col gap-2">
            <b className="text-sm text-[#151035]">People</b>
            {form.people.map((p, i) => (
              <span key={p.id || `new-${i}`} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                <Input value={p.name} onChange={setPerson(i, "name")} placeholder="Name" aria-label="Name" />
                <Input value={p.role} onChange={setPerson(i, "role")} placeholder="Role" aria-label="Role" />
                <Input value={p.email} onChange={setPerson(i, "email")} placeholder="Email" aria-label="Email" />
                <button type="button" aria-label="Remove person" className="text-[#8A86A0] hover:text-[#B91C1C]" onClick={() => setForm((x) => ({ ...x, people: x.people.filter((_, j) => j !== i) }))}><X className="h-4 w-4" aria-hidden="true" /></button>
              </span>
            ))}
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => setForm((x) => ({ ...x, people: [...x.people, { name: "", role: "", email: "" }] }))}>Add a person</Button>
          </div>
          <Field label="Notes">{(id) => <Textarea id={id} rows={3} value={form.notes} onChange={set("notes")} />}</Field>
        </div>
      </Drawer>
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} tone="danger" confirmLabel="Delete"
        onConfirm={async () => { try { await api.del(`/console/prospects/${prospect.id}`); toast.success("Deleted."); onSaved(); } catch (err) { toast.error(err); } }}
        title={`Delete ${prospect?.name || "this prospect"}?`} body="It has no asks, so nothing else is removed." />
    </>
  );
}

/* ---------------- Management: every nudge sent, to whom and where ---------------- */

function NudgeLog() {
  const [person, setPerson] = useState("");
  const [from, setFrom] = useState("");
  const people = useApi("/console/prospects?status=all");
  const qs = [person && `person=${person}`, from && `from=${from}`].filter(Boolean).join("&");
  const { data, error, reload } = useApi(`/console/prospects/nudges${qs ? `?${qs}` : ""}`);
  return (
    <>
      <PageHeader title="Nudges sent" description="Every nudge the follow-up system has sent: when, to whom, for which ask, and where it showed. Owners are nudged every 2 days once an ask is due, until it's closed or snoozed." />
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <Filter label="Person" value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">Everyone</option>
            {(people.data?.people || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Filter>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4A4566]">Since
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : !data ? <LoadingState /> : !data.items.length ? (
          <EmptyState icon={BellRing} title="No nudges yet" body="They start once an open ask's follow-up day comes and nobody has acted." />
        ) : (
          <TableWrap>
            <thead><tr><th>Day</th><th>To</th><th>Ask</th><th>Where</th></tr></thead>
            <tbody>
              {data.items.map((n) => (
                <tr key={n.id}>
                  <td className="whitespace-nowrap text-[13px]">{prettyDay(n.day)}</td>
                  <td className="text-[13px] font-semibold">{n.toName}</td>
                  <td className="text-[13px]">{n.prospect} · {n.askType === "proposal" ? "Proposal" : n.askType}{n.title ? ` (${n.title})` : ""}<span className="block text-xs text-[#8A86A0]">{n.text}</span></td>
                  <td className="text-[13px]">{n.channels.map((c) => CHANNEL_LABEL[c] || c).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
