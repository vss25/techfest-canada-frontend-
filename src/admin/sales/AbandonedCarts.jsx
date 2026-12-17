import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, CircleDollarSign, Download, Info, PhoneCall, Search, ShoppingCart, UserRoundCheck } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { ADMIN_API, api, getToken } from "../api";
import { useAdmin } from "../adminContext";
import { useAdminEvent, adminEventKey } from "../eventContext";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select, StatTile, TableWrap, focusRing } from "../ui";
import { ago, when } from "../format";

/* =========================================================
   Admin › Sales › Abandoned carts (Dec 16 2026)
   The owner: "I want the abanonded cart session saved especically
   when someone adds their email or contact details".

   People who started buying tickets for the chosen event on the
   website and stopped: the website's ticket panel saves the cart as
   they pick tickets and type (GET /api/console/abandoned-carts,
   backend routes/abandonedCarts.js). A cart leaves this list by
   itself once its order is paid. Shown: who (as far as they typed),
   what was in the cart and its list-price value, how far they got,
   where they came from and when; staff mark each one New /
   Contacted / Closed. By default only carts with an email or a
   phone number; "Include carts with no contact details" shows the
   rest. The CSV is for management (emails and phone numbers).
   Nobody is emailed from here: following up is done by a person.
========================================================= */

const PAGE = 50;
const STATUS_TONE = { new: "pink", contacted: "purple", closed: "neutral" };
const STEP_TONE = { tickets: "neutral", details: "orange", payment: "good" };
const money = (cents, currency = "CAD") => new Intl.NumberFormat("en-CA", { style: "currency", currency, maximumFractionDigits: cents % 100 ? 2 : 0 }).format((Number(cents) || 0) / 100);

export default function AbandonedCarts() {
  const { isManagement } = useAdmin();
  const { current } = useAdminEvent();
  const eventKey = adminEventKey(current);
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState("");
  const [local, setLocal] = useState({}); // id → row, after a status change
  const page = Math.max(0, Number(params.get("page")) || 0);
  const status = params.get("status") || "";
  const step = params.get("step") || "";
  const all = params.get("show") === "all";
  const dq = useDebounced(q.trim(), 300);

  const filters = new URLSearchParams();
  if (eventKey) filters.set("eventKey", eventKey);
  if (dq) filters.set("q", dq);
  if (status) filters.set("status", status);
  if (step) filters.set("step", step);
  if (all) filters.set("show", "all");
  const qs = new URLSearchParams(filters);
  qs.set("page", String(page));
  const { data, error, loading, reload, refreshing } = useApi(`/console/abandoned-carts?${qs}`);

  const update = (next) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) { if (v === "" || v == null || v === 0) p.delete(k); else p.set(k, String(v)); }
    setParams(p, { replace: true });
  };
  const counts = data?.counts || {};
  const rows = (data?.rows || []).map((r) => local[r.id] || r);
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const statuses = data?.statuses || [{ key: "new", label: "New" }, { key: "contacted", label: "Contacted" }, { key: "closed", label: "Closed" }];
  const steps = data?.steps || [];
  const filtered = !!(dq || status || step);

  const setStatus = async (row, next) => {
    if (next === row.status) return;
    setSaving(row.id);
    try {
      const out = await api.patch(`/console/abandoned-carts/${row.id}`, { status: next });
      setLocal((m) => ({ ...m, [row.id]: out.row }));
      reload();
    } catch (err) { toast.error(err); } finally { setSaving(""); }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await fetch(`${ADMIN_API}/console/abandoned-carts/export${filters.toString() ? `?${filters}` : ""}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || `Export failed (${res.status})`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `ttfc-abandoned-carts-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { toast.error(err); } finally { setExporting(false); }
  };

  const chip = (key, label, n) => (
    <button key={key || "all"} type="button" aria-pressed={status === key} onClick={() => update({ status: key, page: 0 })}
      className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold transition ${status === key ? "bg-ttfc-contrast/10 text-ttfc-text" : "text-ttfc-muted hover:bg-ttfc-contrast/5 hover:text-ttfc-text"} ${focusRing}`}>
      {label}<span className="rounded-full bg-ttfc-contrast/5 px-1.5 text-[11px] tabular-nums">{(n ?? 0).toLocaleString()}</span>
    </button>
  );

  return (
    <>
      <PageHeader eyebrow="Sales" title="Abandoned carts"
        description={`People who started buying tickets${current?.name ? ` for ${current.name}` : ""} on the website and stopped before paying. A cart leaves this list by itself once it is paid for.`} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="To follow up" value={data ? (counts.new ?? 0).toLocaleString() : "…"} icon={ShoppingCart} tone="pink" hint="New, with an email or phone" />
        <StatTile label="Contacted" value={data ? (counts.contacted ?? 0).toLocaleString() : "…"} icon={PhoneCall} tone="purple" />
        <StatTile label="Closed" value={data ? (counts.closed ?? 0).toLocaleString() : "…"} icon={UserRoundCheck} tone="neutral" />
        <StatTile label="In open carts" value={data ? money(counts.valueCents ?? 0) : "…"} icon={CircleDollarSign} tone="good" hint="List price, before discounts and tax" />
      </div>

      <Banner tone="info" icon={Info} className="mb-5" title="How this works">
        The website saves a cart as someone picks tickets and types their details, even if they never press Pay. Nobody is emailed
        automatically: reach out yourself, then mark the cart Contacted or Closed.
        {!isManagement && " Downloading the list as a CSV is for management."}
      </Banner>

      <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Follow-up">
        {chip("", "All", counts.withContact)}
        {statuses.map((s) => chip(s.key, s.label, counts[s.key]))}
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ttfc-dim" aria-hidden="true" />
          <Input type="search" value={q} onChange={(e) => { setQ(e.target.value); update({ q: e.target.value.trim(), page: 0 }); }}
            placeholder="Search name, company, email, phone or code" className="pl-9" aria-label="Search abandoned carts" />
        </div>
        <Select value={step} onChange={(e) => update({ step: e.target.value, page: 0 })} aria-label="How far they got" className="sm:w-48">
          <option value="">Any step</option>
          {steps.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </Select>
        <label className="inline-flex items-center gap-2 text-sm text-ttfc-muted">
          <input type="checkbox" checked={all} onChange={(e) => update({ show: e.target.checked ? "all" : "", page: 0 })} className="h-4 w-4 accent-[#C5408A]" />
          Include carts with no contact details{counts.noContact ? ` (${counts.noContact.toLocaleString()})` : ""}
        </label>
        <p className="text-sm text-ttfc-muted sm:ml-auto" aria-live="polite">
          {loading ? "Loading…" : `${total.toLocaleString()} ${total === 1 ? "cart" : "carts"}`}{refreshing && !loading ? " · updating…" : ""}
        </p>
        {isManagement && <Button icon={Download} loading={exporting} onClick={exportCsv} disabled={!total} title="Every cart matching these filters, with emails and phone numbers">Download CSV</Button>}
      </div>

      {loading ? <LoadingState label="Loading abandoned carts…" /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : !rows.length ? (
        <EmptyState icon={ShoppingCart}
          title={filtered ? "No carts match" : "No abandoned carts"}
          body={filtered ? "Try another filter or search." : all ? "Nobody has started a ticket checkout for this event and left." : "Nobody has left their details and stopped before paying. Carts without an email or phone number are hidden: tick the box above to see them."} />
      ) : (
        <>
          <TableWrap>
            <thead>
              <tr><th>Last seen</th><th>Who</th><th>Contact</th><th>In the cart</th><th>Value</th><th>Got as far as</th><th>Came from</th><th>Follow-up</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="whitespace-nowrap text-ttfc-muted">
                    <span title={when(r.lastSeenAt)}>{ago(r.lastSeenAt)}</span>
                    <span className="block text-[11px] text-ttfc-dim">Started {when(r.firstSeenAt)}</span>
                  </td>
                  <td className="max-w-[220px]">
                    {r.booker.name ? <span className="block truncate font-semibold text-ttfc-text" title={r.booker.name}>{r.booker.name}</span> : <span className="text-xs text-ttfc-dim">No name yet</span>}
                    {r.booker.company && <span className="block truncate text-ttfc-muted" title={r.booker.company}>{r.booker.company}</span>}
                    {r.attendees.length > 1 && (
                      <span className="mt-1 block text-[11px] text-ttfc-dim" title={r.attendees.map((a) => [a.name, a.email].filter(Boolean).join(" · ")).join("\n")}>
                        + {r.attendees.length - 1} other {r.attendees.length === 2 ? "attendee" : "attendees"} typed
                      </span>
                    )}
                  </td>
                  <td className="max-w-[240px] font-mono text-xs">
                    {r.booker.email
                      ? <a href={`mailto:${r.booker.email}`} className="block truncate text-ttfc-muted hover:text-ttfc-pink hover:underline" title={r.booker.email}>{r.booker.email}</a>
                      : !r.booker.phone && <span className="font-sans text-ttfc-dim">None yet</span>}
                    {r.booker.phone && <a href={`tel:${r.booker.phone.replace(/[^\d+]/g, "")}`} className="mt-0.5 block text-ttfc-muted hover:text-ttfc-pink hover:underline">{r.booker.phone}</a>}
                  </td>
                  <td className="max-w-[240px] text-ttfc-muted">
                    {r.items.length ? r.items.map((i, k) => <span key={k} className="block">{i.quantity} × {i.name}</span>) : <span className="text-xs text-ttfc-dim">No tickets picked</span>}
                    {r.promoCode && <span className="mt-1 block text-[11px] text-ttfc-dim">Code typed: <span className="font-mono">{r.promoCode}</span></span>}
                  </td>
                  <td className="whitespace-nowrap tabular-nums text-ttfc-text">{r.valueCents ? money(r.valueCents, r.currency) : "—"}</td>
                  <td>
                    <Badge tone={STEP_TONE[r.step] || "neutral"}>{r.stepLabel}</Badge>
                    {r.orderStarted && <span className="mt-1 block text-[11px] text-ttfc-dim">Pressed Pay, didn’t finish</span>}
                  </td>
                  <td className="max-w-[220px] text-[11px] text-ttfc-dim">
                    {r.srcVisit ? <span className="block" title={r.srcVisit}>{r.srcVisit.length > 90 ? `${r.srcVisit.slice(0, 90)}…` : r.srcVisit}</span> : "Not known"}
                    {r.srcFirst && r.srcFirst !== "same as this visit" && <span className="mt-1 block" title={r.srcFirst}>First visit: {r.srcFirst.length > 70 ? `${r.srcFirst.slice(0, 70)}…` : r.srcFirst}</span>}
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      <Select value={r.status} disabled={saving === r.id} onChange={(e) => setStatus(r, e.target.value)} aria-label={`Follow-up for ${r.booker.name || r.booker.email || "this cart"}`} className="w-32">
                        {statuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </Select>
                      <Badge tone={STATUS_TONE[r.status] || "neutral"}>{statuses.find((s) => s.key === r.status)?.label || r.status}</Badge>
                    </span>
                    {r.statusBy && <span className="mt-1 block text-[11px] text-ttfc-dim">{r.statusBy} · {ago(r.statusAt)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <Button icon={ChevronLeft} disabled={page === 0} onClick={() => update({ page: page - 1 })}>Previous</Button>
              <span className="text-sm text-ttfc-muted">Page {page + 1} of {pages}</span>
              <Button disabled={page + 1 >= pages} onClick={() => update({ page: page + 1 })}>Next <ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
