import { ReadinessStrip } from "../cms/ReadinessCard";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, Archive, ArchiveRestore, ArrowUpDown, ChevronDown, Package, Pencil, Percent, Plus, RefreshCw, Save, Sparkles, Store, Tag, Ticket, Trash2,
} from "lucide-react";
import { adminEventKey, useAdminEvent, withEvent } from "../eventContext";
import { useApi } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { torontoLocalToIso, isoToTorontoLocal, endsLabel } from "../../lib/promoOffer";
import {
  Badge, Banner, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PageHeader, Select, StatTile, Switch,
  TableWrap, focusRing,
} from "../ui";
import { day, num } from "../format";
import { useAdmin } from "../adminContext";

/* Passes the Tickets page sells. A missing row means checkout for it would fail. */
const SITE_PASSES = ["connect", "influence", "power", "apex"];
const TIER_NAMES = { speaker: "Speaker Pass", vip: "VIP", "booth-single": "Single booth", "booth-double": "Double booth", "booth-triple": "Triple booth", "booth-quadruple": "Quadruple booth" };
const isBooth = (t) => String(t).startsWith("booth-");
const label = (t) => TIER_NAMES[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, " ") : "—");
const cadFmt = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const cad = (v) => cadFmt.format(Number(v) || 0);

function TierCard({ item, onSaved, onArchive, canEdit }) {
  const toast = useToast();
  const [price, setPrice] = useState(String(item.price ?? 0));
  const [total, setTotal] = useState(String(item.total ?? 0));
  // Scheduled price change (both empty = none)
  const [nextPrice, setNextPrice] = useState(item.nextPrice != null ? String(item.nextPrice) : "");
  const [nextAt, setNextAt] = useState(isoToTorontoLocal(item.nextPriceAt));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const sold = item.sold || 0;
  const remaining = Math.max(0, (item.total || 0) - sold);
  const pct = item.total > 0 ? Math.min(100, Math.round((sold / item.total) * 100)) : 0;
  const scheduleDirty = nextPrice !== (item.nextPrice != null ? String(item.nextPrice) : "") || nextAt !== isoToTorontoLocal(item.nextPriceAt);
  const dirty = price !== String(item.price ?? 0) || total !== String(item.total ?? 0) || scheduleDirty;
  const soldOut = item.total > 0 && remaining === 0;

  const save = async (e) => {
    e.preventDefault();
    const p = Number(price); const t = Number(total);
    if (!Number.isFinite(p) || p < 0) { setErr("Price must be 0 or more"); return; }
    if (!Number.isInteger(t) || t < 0) { setErr("Allocation must be a whole number"); return; }
    if (t < sold) { setErr(`Allocation can't be below the ${sold} already sold`); return; }
    if (scheduleDirty && (nextPrice === "") !== (nextAt === "")) { setErr("A price change needs both the new price and when it starts"); return; }
    if (nextPrice !== "" && !(Number(nextPrice) > 0)) { setErr("New price must be more than 0"); return; }
    setErr(""); setSaving(true);
    try {
      const body = {};
      if (p !== item.price) body.price = p;
      if (t !== item.total) body.total = t;
      if (scheduleDirty) {
        body.nextPrice = nextPrice === "" ? null : Number(nextPrice);
        body.nextPriceAt = nextAt === "" ? null : torontoLocalToIso(nextAt);
      }
      await api.put(`/admin/inventory/${encodeURIComponent(item.tier)}`, body);
      toast.success(`${label(item.tier)} updated`);
      onSaved();
    } catch (e2) { setErr(e2.message); toast.error(e2); } finally { setSaving(false); }
  };

  return (
    <Card as="form" onSubmit={save} className="flex flex-col gap-4" noValidate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-ttfc-text">{label(item.tier)}</h3>
          {canEdit && <p className="text-sm text-ttfc-muted">{cad(item.price)} <span className="text-ttfc-dim">+ HST</span></p>}
          {canEdit && item.nextPrice != null && item.nextPriceAt && (
            <p className="mt-0.5 text-xs font-semibold text-ttfc-orange">Goes to {cad(item.nextPrice)} on {endsLabel(item.nextPriceAt)}</p>
          )}
        </div>
        {soldOut ? <Badge tone="warn">Sold out</Badge> : <Badge tone="good">On sale</Badge>}
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between text-sm">
          <span className="text-ttfc-muted"><b className="text-ttfc-text tabular-nums">{num(sold)}</b> sold of {num(item.total)}</span>
          <span className="tabular-nums text-ttfc-muted">{num(remaining)} left</span>
        </div>
        <div className="h-2.5 rounded-full bg-ttfc-contrast/5" role="progressbar" aria-valuemin={0} aria-valuemax={item.total || 0} aria-valuenow={sold} aria-label={`${label(item.tier)} sold`}>
          <div className="h-2.5 rounded-full bg-gradient-to-r from-ttfc-pink to-ttfc-orange" style={{ width: `${sold > 0 ? Math.max(3, pct) : 0}%` }} />
        </div>
        <p className="mt-1 text-xs text-ttfc-dim">{pct}% sold</p>
      </div>

      {canEdit && <>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price (CAD)">{(id) => <Input id={id} type="number" min={0} step="1" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />}</Field>
        <Field label="Allocation">{(id) => <Input id={id} type="number" min={sold} step="1" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} />}</Field>
      </div>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Price change (optional)</legend>
        <Field label="New price (CAD)">{(id) => <Input id={id} type="number" min={1} step="1" inputMode="numeric" value={nextPrice} onChange={(e) => setNextPrice(e.target.value)} placeholder="None" />}</Field>
        <Field label="From (Toronto time)">{(id) => <Input id={id} type="datetime-local" value={nextAt} onChange={(e) => setNextAt(e.target.value)} />}</Field>
        <p className="col-span-2 -mt-1 text-xs text-ttfc-dim">
          {nextPrice && nextAt ? `Switches to ${cad(nextPrice)} by itself on ${endsLabel(torontoLocalToIso(nextAt))}: website, checkout and upgrades.` : "Set both to change the price automatically at that moment."}
          {(nextPrice || nextAt) && <> <button type="button" className="font-semibold text-ttfc-pink hover:underline" onClick={() => { setNextPrice(""); setNextAt(""); }}>Clear</button></>}
        </p>
      </fieldset>
      {err && <p role="alert" className="-mt-2 text-xs text-red-300">{err}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ttfc-line pt-4">
        <Button type="submit" size="sm" variant="primary" icon={Save} disabled={!dirty} loading={saving}>Save</Button>
        {dirty && <Button size="sm" variant="ghost" onClick={() => { setPrice(String(item.price ?? 0)); setTotal(String(item.total ?? 0)); setNextPrice(item.nextPrice != null ? String(item.nextPrice) : ""); setNextAt(isoToTorontoLocal(item.nextPriceAt)); setErr(""); }}>Undo</Button>}
        <span className="flex-1" />
        <Button size="sm" variant="ghost" icon={Archive} onClick={() => onArchive(item)}>Remove from sale</Button>
      </div>
      </>}
    </Card>
  );
}

function genCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "TTFC";
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/* Usage limit: "" = unlimited, else a whole number of 1 or more (the backend checks too). */
const limitError = (v) => {
  const s = String(v ?? "").trim();
  return s === "" || (/^\d+$/.test(s) && Number(s) >= 1) ? "" : "Usage limit must be a whole number of 1 or more, or empty for unlimited";
};
const limitValue = (v) => (String(v ?? "").trim() === "" ? null : Number(v));
/* "Used" = paid uses from Stripe (what the backend counts against the limit);
   the Mongo counter only when Stripe is unavailable. */
const usedOf = (p) => (p.paidUses != null ? p.paidUses : p.timesUsed ?? 0);
const isFullPromo = (p) => p.maxUses > 0 && usedOf(p) >= p.maxUses;

const PROMO_SORTS = {
  newest: { label: "Newest first", cmp: () => 0 },
  most: { label: "Most used", cmp: (a, b) => usedOf(b) - usedOf(a) },
  least: { label: "Least used", cmp: (a, b) => usedOf(a) - usedOf(b) },
  limit: {
    label: "Closest to limit",
    // Share of the limit used; codes without a limit go last
    cmp: (a, b) => (b.maxUses ? usedOf(b) / b.maxUses : -1) - (a.maxUses ? usedOf(a) / a.maxUses : -1),
  },
};

/** Discount, scope and usage limit: shared by the create form and the edit dialog. */
function PromoTermsFields({ passes, discount, setDiscount, tiers, setTiers, maxUses, setMaxUses, used, ends, setEnds }) {
  const over = used != null && limitValue(maxUses) != null && !limitError(maxUses) && used >= limitValue(maxUses);
  return (
    <>
      <Field label="Discount (%)">{(id) => (
        <div className="flex flex-wrap items-center gap-2">
          {["10", "25", "50"].map((d) => (
            <button key={d} type="button" onClick={() => setDiscount(d)} aria-pressed={discount === d}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${discount === d ? "border-ttfc-pink bg-ttfc-pink/15 text-ttfc-contrast" : "border-ttfc-line text-ttfc-muted hover:text-ttfc-text"} ${focusRing}`}>{d}%</button>
          ))}
          <Input id={id} type="number" min={1} max={100} value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24" aria-label="Custom discount percent" />
        </div>
      )}</Field>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Valid for</legend>
        <div className="flex flex-wrap gap-2">
          {passes.map((t) => {
            const on = tiers.includes(t);
            return (
              <button key={t} type="button" aria-pressed={on} onClick={() => setTiers((xs) => (on ? xs.filter((x) => x !== t) : [...xs, t]))}
                className={`rounded-xl border px-3 py-1.5 text-sm font-semibold transition ${on ? "border-ttfc-purple bg-ttfc-purple/20 text-ttfc-contrast" : "border-ttfc-line text-ttfc-muted hover:text-ttfc-text"} ${focusRing}`}>{label(t)}</button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-ttfc-dim">{tiers.length ? `Only ${tiers.map(label).join(", ")}` : "Nothing selected = all passes"}</p>
      </fieldset>
      <Field label="Usage limit" hint="How many times this code can be used. Leave empty for unlimited." error={limitError(maxUses) || (over ? `Already used ${num(used)} times, so the code will stop working right away.` : "")}>
        {(id) => <Input id={id} type="number" min={1} step="1" inputMode="numeric" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Unlimited" className="w-40" />}
      </Field>
      <Field label="Ends (Toronto time)" hint={ends ? `Stops working after ${endsLabel(torontoLocalToIso(ends))}.` : "Leave empty to keep the code running until you turn it off."}>
        {(id) => (
          <div className="flex items-center gap-2">
            <Input id={id} type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} className="w-56" />
            {ends && <Button size="sm" variant="ghost" onClick={() => setEnds("")}>Clear</Button>}
          </div>
        )}
      </Field>
    </>
  );
}

/** "12 / 50" with a small bar when there's a limit, "12" otherwise. */
function PromoUsed({ p }) {
  const used = usedOf(p);
  const max = p.maxUses > 0 ? p.maxUses : null;
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <>
      <dd className="text-2xl font-bold tabular-nums text-ttfc-text">
        {num(used)}{max != null && <span className="text-base font-semibold text-ttfc-muted"> / {num(max)}</span>}
      </dd>
      {max != null && (
        <dd className="mt-1.5 h-1.5 rounded-full bg-ttfc-contrast/10" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label={`${p.code} used ${used} of ${max}`}>
          <div className={`h-1.5 rounded-full ${used >= max ? "bg-amber-400" : "bg-gradient-to-r from-ttfc-pink to-ttfc-orange"}`} style={{ width: `${used > 0 ? Math.max(4, pct) : 0}%` }} />
        </dd>
      )}
    </>
  );
}

function EditPromo({ promo, passes, onClose, onSaved }) {
  const toast = useToast();
  const [discount, setDiscount] = useState(String(promo.discount ?? ""));
  const [tiers, setTiers] = useState(Array.isArray(promo.tiers) ? promo.tiers : []);
  const [maxUses, setMaxUses] = useState(promo.maxUses ? String(promo.maxUses) : "");
  const [ends, setEnds] = useState(isoToTorontoLocal(promo.expiresAt));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async (e) => {
    e?.preventDefault();
    const d = Number(discount);
    if (!Number.isFinite(d) || d < 1 || d > 100) { setErr("Discount must be between 1 and 100"); return; }
    if (limitError(maxUses)) { setErr(limitError(maxUses)); return; }
    setErr(""); setBusy(true);
    try {
      const expiresAt = torontoLocalToIso(ends);
      const out = await api.put(`/admin/promos/${promo._id}`, { discount: d, tiers, maxUses: limitValue(maxUses), expiresAt });
      toast.success(`${promo.code} updated`);
      const endsAt = out?.expiresAt ?? expiresAt;
      onSaved({ discount: out?.discount ?? d, tiers: out?.tiers ?? tiers, maxUses: out?.maxUses ?? limitValue(maxUses), expiresAt: endsAt,
        expired: !!endsAt && new Date(endsAt).getTime() < Date.now(),
        // On / Off and "Waits for a manager" as the server left them: staff changing the terms can switch a code off.
        ...(typeof out?.active === "boolean" ? { active: out.active } : {}), ...(typeof out?.waiting === "boolean" ? { waiting: out.waiting } : {}),
        ...(out?.approval ? { approval: out.approval } : {}) });
      onClose();
    } catch (e2) { setErr(e2.message); toast.error(e2); } finally { setBusy(false); }
  };

  // Every input is inside the form, so Enter in any of them saves
  const formId = `edit-promo-${promo._id}`;
  return (
    <Modal open onClose={busy ? () => {} : onClose} title={`Edit ${promo.code}`} description="Changes apply to new checkouts. Orders already paid aren't affected."
      footer={<>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form={formId} variant="primary" icon={Save} loading={busy}>Save changes</Button>
      </>}>
      <form id={formId} onSubmit={save} className="space-y-4" noValidate>
        <PromoTermsFields passes={passes} discount={discount} setDiscount={setDiscount} tiers={tiers} setTiers={setTiers}
          maxUses={maxUses} setMaxUses={setMaxUses} used={usedOf(promo)} ends={ends} setEnds={setEnds} />
        {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
      </form>
    </Modal>
  );
}

export function PromoCodes({ passes, heading = true }) {
  const toast = useToast();
  const { isManagement } = useAdmin();
  // Nov 23 2026: the chosen event's codes (codes from before carry none: the 2026 main event's).
  const { current } = useAdminEvent();
  const { data, error, loading, reload, setData } = useApi(withEvent("/admin/promos", current));
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState("10");
  const [tiers, setTiers] = useState([]);
  const [maxUses, setMaxUses] = useState("");
  const [ends, setEnds] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [editing, setEditing] = useState(null);
  const [sort, setSort] = useState("newest");

  const sorted = useMemo(
    () => (Array.isArray(data) ? [...data].sort(PROMO_SORTS[sort]?.cmp || PROMO_SORTS.newest.cmp) : []),
    [data, sort],
  );

  const create = async (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase().replace(/\s+/g, "");
    const d = Number(discount);
    if (!c) { setErr("Enter a code or click Generate"); return; }
    if (!Number.isFinite(d) || d < 1 || d > 100) { setErr("Discount must be between 1 and 100"); return; }
    if (limitError(maxUses)) { setErr(limitError(maxUses)); return; }
    setErr(""); setBusy(true);
    try {
      const expiresAt = torontoLocalToIso(ends);
      const out = await api.post("/admin/promos", { code: c, discount: d, tiers, maxUses: limitValue(maxUses), expiresAt, eventKey: adminEventKey(current) || undefined });
      const lim = limitValue(maxUses);
      if (out.waiting) toast.success(out.notice || `Saved ${out.code}. A manager approves it before it works.`);
      else toast.success(`Created ${out.code || c}: ${out.discount ?? d}% off ${tiers.length ? tiers.map(label).join(", ") : "all passes"}${lim ? `, ${num(lim)} uses` : ""}${expiresAt ? `, ends ${endsLabel(expiresAt)}` : ""}`);
      setCode(""); setDiscount("10"); setTiers([]); setMaxUses(""); setEnds(""); reload();
    } catch (e2) { setErr(e2.message); toast.error(e2); } finally { setBusy(false); }
  };

  const toggle = async (p) => {
    setData((xs) => (xs || []).map((x) => (x._id === p._id ? { ...x, active: !p.active } : x)));
    try {
      const out = await api.put(`/admin/promos/${p._id}`, { active: !p.active });
      // The card follows the server's answer (a manager switching a waiting code on also approves it).
      if (typeof out?.active === "boolean") setData((xs) => (xs || []).map((x) => (x._id === p._id ? { ...x, active: out.active, waiting: !!out.waiting, canApprove: !!x.canApprove && !!out.waiting } : x)));
      toast.success(`${p.code} ${p.active ? "turned off" : "turned on"}`);
    }
    catch (e2) { toast.error(e2); reload(); }
  };

  return (
    <section aria-labelledby="promos-h" className={heading ? "mt-10" : ""}>
      <h2 id="promos-h" className={heading ? "mb-1 flex items-center gap-2 text-base font-semibold" : "sr-only"}><Tag className="h-4 w-4 text-ttfc-pink" aria-hidden="true" /> Promo codes</h2>
      {heading && <p className="mb-4 text-sm text-ttfc-muted">Discount codes buyers enter at checkout. Used = paid orders with the code.</p>}
      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Card as="form" onSubmit={create} className="space-y-4" noValidate>
          <h3 className="text-sm font-semibold">New code</h3>
          <Field label="Code">{(id) => (
            <div className="flex gap-2">
              <Input id={id} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TTFCSPRING" className="font-mono tracking-wider" />
              <Button icon={Sparkles} onClick={() => setCode(genCode())}>Generate</Button>
            </div>
          )}</Field>
          <PromoTermsFields passes={passes} discount={discount} setDiscount={setDiscount} tiers={tiers} setTiers={setTiers} maxUses={maxUses} setMaxUses={setMaxUses} ends={ends} setEnds={setEnds} />
          {!isManagement && <p className="text-xs text-ttfc-muted">More than 50% off, free tickets, or no usage limit: the code is saved switched off until a manager approves it.</p>}
          {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
          <Button type="submit" variant="primary" icon={Plus} loading={busy} className="w-full">Create promo code</Button>
        </Card>

        <div className="min-w-0">
          {loading ? <LoadingState /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : !data?.length ? (
            <EmptyState icon={Percent} title="No promo codes yet" body="Create one on the left." />
          ) : (
            <>
              {data.some((p) => p.paidUses == null) && (
                <p className="mb-3 flex items-start gap-1.5 text-xs text-amber-200/90">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Stripe is unavailable, so paid uses can't be counted right now. Showing checkout attempts instead.
                  {data.find((p) => p.usageError)?.usageError ? ` (${data.find((p) => p.usageError).usageError})` : ""}
                </p>
              )}
              {data.length > 1 && (
                <div className="mb-3 flex items-center justify-end gap-2">
                  <label htmlFor="promo-sort" className="flex items-center gap-1.5 text-xs font-semibold text-ttfc-dim"><ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" /> Sort</label>
                  <Select id="promo-sort" value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto py-1.5 text-xs">
                    {Object.entries(PROMO_SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                  </Select>
                </div>
              )}
              <ul className="grid gap-3 lg:grid-cols-2">
                {sorted.map((p) => {
                  const paid = p.paidUses != null;
                  const full = isFullPromo(p);
                  return (
                    <li key={p._id} className={`rounded-[18px] border bg-ttfc-panel p-4 ${p.active ? "border-ttfc-line" : "border-dashed border-ttfc-line opacity-75"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 font-mono text-base font-bold tracking-wider text-ttfc-text">
                            {p.code}
                            {full && <Badge tone="warn" className="font-sans tracking-normal">Full</Badge>}
                            {p.expired && <Badge tone="warn" className="font-sans tracking-normal">Expired</Badge>}
                            {p.waiting && <Badge tone="warn" className="font-sans tracking-normal">Waits for a manager</Badge>}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <Badge tone="pink">{p.discount}% off</Badge>
                            {Array.isArray(p.tiers) && p.tiers.length ? p.tiers.map((t) => <Badge key={t} tone="purple">{label(t)}</Badge>) : <Badge tone="good">All passes</Badge>}
                            {p.expiresAt && !p.expired && <Badge tone="neutral">Ends {endsLabel(p.expiresAt)}</Badge>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-ttfc-muted">{p.active ? "On" : "Off"}</span>
                          <Switch checked={!!p.active} disabled={p.waiting && !isManagement} onChange={() => toggle(p)} ariaLabel={`${p.code} active`} />
                        </div>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="col-span-2 rounded-xl bg-ttfc-contrast/5 px-3 py-2 sm:col-span-1">
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ttfc-dim">Used</dt>
                          <PromoUsed p={p} />
                          {!paid && <dd className="text-[10px] text-amber-200/80">(Stripe unavailable)</dd>}
                        </div>
                        {isManagement && <div className="px-1 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wider text-ttfc-dim">Revenue</dt><dd className="text-sm font-semibold tabular-nums">{paid ? cad(p.revenue) : "—"}</dd></div>}
                        {isManagement && <div className="px-1 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wider text-ttfc-dim">Discount given</dt><dd className="text-sm font-semibold tabular-nums">{paid ? cad(p.discountGiven) : "—"}</dd></div>}
                        <div className="px-1 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wider text-ttfc-dim">Last used</dt><dd className="text-sm">{p.lastUsedAt ? day(p.lastUsedAt) : "Never"}</dd></div>
                      </dl>
                      {p.waiting && (
                        <p className="mt-3 rounded-lg bg-[#FFF7E6] px-3 py-2 text-xs text-[#7A4B00]">
                          {p.approval?.requestedBy || "Staff"} made it: {(p.approval?.reasons || []).join(" and ") || "needs a manager"}. It's switched off until a manager approves it.
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ttfc-line pt-3">
                        <Link to={`/admin/attendees?promo=${encodeURIComponent(p.code)}`} className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-ttfc-pink hover:bg-ttfc-contrast/5 ${focusRing}`}>
                          <Ticket className="h-4 w-4" aria-hidden="true" /> See tickets
                        </Link>
                        <span className="flex-1" />
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(p)}>Edit</Button>
                        {p.canApprove && <Button size="sm" variant="success" onClick={async () => {
                          try { await api.post(`/admin/promos/${p._id}/approve`, {}); toast.success(`${p.code} approved and switched on`); reload(); } catch (e2) { toast.error(e2); }
                        }}>Approve</Button>}
                        {isManagement && <Button size="sm" variant="dangerOutline" icon={Trash2} onClick={() => setDeleting(p)}>Delete</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
      {editing && (
        <EditPromo promo={editing} passes={passes} onClose={() => setEditing(null)}
          onSaved={(patch) => setData((xs) => (xs || []).map((x) => (x._id === editing._id ? { ...x, ...patch } : x)))} />
      )}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete promo code ${deleting?.code}?`}
        body="Buyers won't be able to use it any more. Orders already paid with it aren't affected. To pause it instead, switch it off."
        confirmLabel="Delete code"
        onConfirm={async () => { await api.del(`/admin/promos/${deleting._id}`); setData((xs) => (xs || []).filter((x) => x._id !== deleting._id)); toast.success(`${deleting.code} deleted`); }}
      />
    </section>
  );
}

export default function Inventory() {
  const toast = useToast();
  const { isManagement } = useAdmin();
  const { data, error, loading, reload, refreshing } = useApi("/admin/inventory");
  const [archiving, setArchiving] = useState(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const [restoring, setRestoring] = useState("");
  const [recount, setRecount] = useState(null);   // { changes, boothNote } preview
  const [checking, setChecking] = useState(false);

  // Recount "sold" from real tickets (hidden test/duplicate tickets don't count).
  const previewRecount = async () => {
    setChecking(true);
    try {
      const out = await api.post("/console/inventory/recount", { preview: true });
      if (!out.changes?.length) toast.success(out.boothNote ? `Counts already match the tickets. ${out.boothNote}` : "Counts already match the tickets");
      else setRecount(out);
    } catch (e) { toast.error(e); } finally { setChecking(false); }
  };

  const list = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const order = (a, b) => (a.price || 0) - (b.price || 0);
  const passes = list.filter((t) => !t.archived && !isBooth(t.tier)).sort(order);
  const booths = list.filter((t) => !t.archived && isBooth(t.tier)).sort(order);
  const removed = list.filter((t) => t.archived).sort((a, b) => a.tier.localeCompare(b.tier));
  const missing = SITE_PASSES.filter((t) => !list.some((i) => i.tier === t));
  const passSold = passes.reduce((s, t) => s + (t.sold || 0), 0);
  const passLeft = passes.reduce((s, t) => s + Math.max(0, (t.total || 0) - (t.sold || 0)), 0);
  const boothSold = booths.reduce((s, t) => s + (t.sold || 0), 0);

  const setArchived = async (item, archived) => {
    await api.put(`/admin/inventory/${encodeURIComponent(item.tier)}`, { archived });
    toast.success(archived ? `${label(item.tier)} removed from sale` : `${label(item.tier)} is back on sale`);
    reload();
  };

  const restore = async (item) => {
    setRestoring(item.tier);
    try { await setArchived(item, false); } catch (e) { toast.error(e); } finally { setRestoring(""); }
  };

  const grid = (items, emptyTitle) => items.length ? (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
      {items.map((t) => <TierCard key={`${t.tier}:${t.price}:${t.total}:${t.sold}:${t.nextPrice}:${t.nextPriceAt}`} item={t} onSaved={reload} onArchive={setArchiving} canEdit={isManagement} />)}
    </div>
  ) : <EmptyState title={emptyTitle} className="py-10" />;

  return (
    <>
      <PageHeader
        eyebrow="Tickets & attendees"
        title="Inventory"
        description={isManagement ? "Prices and allocations for every pass and booth. Prices here are what Stripe charges." : "How many of each pass and booth are sold and left. Only management can change prices or allocations."}
        actions={(
          <div className="flex flex-wrap gap-2">
            {isManagement && (
              <Button variant="secondary" icon={Ticket} onClick={previewRecount} loading={checking}
                title="Set each pass's sold count from the actual tickets">Recount from tickets</Button>
            )}
            <Button icon={RefreshCw} onClick={reload} loading={refreshing && !loading}>Refresh</Button>
          </div>
        )}
      />
      <ReadinessStrip />

      {loading ? <LoadingState /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          {missing.length > 0 && (
            <Banner tone="danger" icon={AlertTriangle} className="mb-6" title="Some passes can't be sold">
              {missing.map(label).join(", ")} {missing.length === 1 ? "is" : "are"} on the Tickets page but {missing.length === 1 ? "has" : "have"} no inventory row, so checkout would fail.
            </Banner>
          )}

          <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <StatTile label="Passes sold" value={num(passSold)} icon={Ticket} tone="pink" hint="Passes on sale now" />
            <StatTile label="Passes left" value={num(passLeft)} icon={Package} tone="purple" />
            <StatTile label="Booths sold" value={num(boothSold)} icon={Store} tone="orange" />
          </div>

          <section aria-labelledby="passes-h" className="mb-10">
            <h2 id="passes-h" className="mb-3 text-base font-semibold">Passes</h2>
            {grid(passes, "No passes on sale")}
          </section>

          <section aria-labelledby="booths-h" className="mb-10">
            <h2 id="booths-h" className="mb-3 text-base font-semibold">Exhibitor booths</h2>
            {grid(booths, "No booths on sale")}
          </section>

          <section aria-labelledby="removed-h">
            <button
              type="button"
              onClick={() => setShowRemoved((v) => !v)}
              aria-expanded={showRemoved}
              aria-controls="removed-list"
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border border-ttfc-line bg-ttfc-panel px-5 py-4 text-left transition hover:border-ttfc-purple/50 ${focusRing}`}
            >
              <span>
                <span id="removed-h" className="block text-base font-semibold">Removed from sale <span className="ml-1 font-normal text-ttfc-dim">({removed.length})</span></span>
                <span className="block text-xs text-ttfc-muted">Hidden from the website, the app and checkout. Tickets already sold stay valid.</span>
              </span>
              <ChevronDown className={`h-5 w-5 shrink-0 text-ttfc-muted transition ${showRemoved ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {showRemoved && (
              <div id="removed-list" className="mt-3">
                {!removed.length ? <EmptyState icon={Archive} title="Nothing removed" className="py-8" /> : (
                  <TableWrap>
                    <thead><tr><th>Pass</th>{isManagement && <th>Price</th>}<th>Sold</th>{isManagement && <th><span className="sr-only">Actions</span></th>}</tr></thead>
                    <tbody>
                      {removed.map((t) => (
                        <tr key={t.tier}>
                          <td className="font-semibold">{label(t.tier)}</td>
                          {isManagement && <td className="text-ttfc-muted">{cad(t.price)}</td>}
                          <td className="tabular-nums text-ttfc-muted">{num(t.sold)} of {num(t.total)}</td>
                          {isManagement && <td className="text-right"><Button size="sm" icon={ArchiveRestore} loading={restoring === t.tier} onClick={() => restore(t)}>Restore</Button></td>}
                        </tr>
                      ))}
                    </tbody>
                  </TableWrap>
                )}
              </div>
            )}
          </section>

          <Banner className="mt-10" icon={Tag} title="Promo codes are in Marketing › Promo codes"
            action={<Link to="/admin/promo-codes" className="text-sm font-semibold text-ttfc-pink hover:underline">Open promo codes</Link>} />
        </>
      )}

      <ConfirmDialog
        open={!!recount}
        onClose={() => setRecount(null)}
        tone="primary"
        title="Update sold counts?"
        body="Sold counts are recounted from the actual tickets. Tickets hidden as tests or duplicates don't count; booths come from paid Stripe orders."
        confirmLabel="Update counts"
        onConfirm={async () => {
          const out = await api.post("/console/inventory/recount", {});
          toast.success(`Updated ${out.changes.length} ${out.changes.length === 1 ? "count" : "counts"}`);
          reload();
        }}
      >
        <ul className="mt-3 space-y-1.5 text-sm">
          {(recount?.changes || []).map((c) => (
            <li key={c.tier} className="flex items-center justify-between rounded-lg bg-ttfc-contrast/5 px-3 py-2">
              <span>{label(c.tier)}{c.archived ? " (removed from sale)" : ""}</span>
              <span className="tabular-nums text-ttfc-dim">{c.from} → <b className="text-ttfc-text">{c.to}</b> sold</span>
            </li>
          ))}
        </ul>
        {recount?.boothNote && <p className="mt-3 text-xs text-ttfc-dim">{recount.boothNote}</p>}
      </ConfirmDialog>

      <ConfirmDialog
        open={!!archiving}
        onClose={() => setArchiving(null)}
        title={`Remove ${archiving ? label(archiving.tier) : ""} from sale?`}
        body="It disappears from the website, the app and checkout. Tickets already sold for it stay valid, and you can restore it any time from “Removed from sale”."
        confirmLabel="Remove from sale"
        onConfirm={() => setArchived(archiving, true)}
      />
    </>
  );
}
