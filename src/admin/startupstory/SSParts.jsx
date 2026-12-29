/* =========================================================
   StartupStory: pieces every screen shares (the panel's own UI kit
   underneath: ../ui.jsx). The page gate (who you are), the 5x5
   pickers, list states, a pager and a startup picker.
========================================================= */
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, Send, Upload, WifiOff, X } from "lucide-react";
import { Badge, Banner, Button, ConfirmDialog, EmptyState, ErrorState, Input, LoadingState, Select, focusRing } from "../ui";
import { useToast } from "../toastContext";
import { ChangeBadge } from "../cms/workflow";
import { ssApi } from "./ssApi";
import { useApi, useDebounced } from "../hooks";
import { useSS } from "./ssContext";
import { useTaxonomy } from "./ssHooks";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { SS_ROLE_LABELS, atLeast } from "./ssRights";

/** Every StartupStory screen sits in this: it waits for GET /console/ss/me, and shows the screen only to a role
 *  that may (`min`). TTFC staff are admins; while the server can't be reached they get a note, not a dead end. */
export function SSPage({ min = "writer", children }) {
  const ss = useSS();
  if (!ss.role && (ss.status === "idle" || ss.status === "loading")) return <LoadingState label="Opening StartupStory…" />;
  if (!ss.role) {
    return <ErrorState error={ss.error || new Error("This account has no StartupStory role yet. Ask a StartupStory admin to invite you.")} title="Couldn't open StartupStory" onRetry={ss.reload} />;
  }
  if (!atLeast(ss.role, min)) {
    return (
      <EmptyState title={`For ${SS_ROLE_LABELS[min].toLowerCase()}s and above`}
        body={`Your StartupStory role is ${SS_ROLE_LABELS[ss.role]}. Ask a StartupStory admin if you need this page.`} />
    );
  }
  return (
    <>
      {ss.offline && (
        <Banner tone="warn" icon={WifiOff} className="mb-4" title="The StartupStory server isn't answering yet">
          You're shown everything as a TTFC admin. Each page loads its own data and says so if it can't; the server still checks every change.
        </Banner>
      )}
      {children}
    </>
  );
}

/** Loading, error or empty for a list; `children` when there are rows. */
export function ListState({ loading, error, onRetry, empty, emptyTitle = "Nothing here yet", emptyBody, emptyIcon, emptyAction, children }) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (empty) return <EmptyState icon={emptyIcon} title={emptyTitle} body={emptyBody} action={emptyAction} />;
  return children;
}

export function RoleBadge({ role }) {
  const tone = { admin: "pink", editor: "purple", writer: "neutral" }[role] || "neutral";
  return <Badge tone={tone}>{SS_ROLE_LABELS[role] || role || "No role"}</Badge>;
}

/** Pillar or sector <select> from the 5x5 (GET /public/taxonomy/5x5). `blank`: the empty choice's words. */
export function TaxonomySelect({ kind, value, onChange, id, blank = "Not set", disabled, className }) {
  const tax = useTaxonomy();
  const items = kind === "sector" ? tax.sectors : tax.pillars;
  return (
    <Select id={id} value={value || ""} disabled={disabled} className={className} onChange={(e) => onChange(e.target.value)}>
      <option value="">{blank}</option>
      {items.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
    </Select>
  );
}

/** "Page 2 of 7" with previous / next. Nothing when there's one page. */
export function Pager({ page = 1, pages = 1, total, onPage }) {
  if (!pages || pages <= 1) return total !== undefined ? <p className="mt-3 text-xs text-ttfc-muted">{total} in all</p> : null;
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-xs text-ttfc-muted">
      {total !== undefined && <span className="mr-auto">{total} in all</span>}
      <Button size="sm" variant="ghost" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span>Page {page} of {pages}</span>
      <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
    </div>
  );
}

/** A search box that reports its (debounced) text. */
export function SearchBox({ value, onChange, placeholder = "Search", label = "Search", className }) {
  return (
    <div className={`relative ${className || ""}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A86A0]" aria-hidden="true" />
      <Input aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="pl-9" />
    </div>
  );
}

/**
 * Pick a startup from the directory by typing its name (GET /console/ss/startups?q=). `valueKey`: "id" (the
 * Mongo id) or "slug". Shows the picked one as a chip with a remove button.
 */
export function StartupPicker({ value, label, onChange, valueKey = "id", disabled, id: idProp, placeholder = "Type a startup's name" }) {
  const auto = useId();
  const id = idProp || auto;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const term = useDebounced(q.trim(), 250);
  const { data, loading, error } = useApi(open && term.length >= 2 ? ssPath("/startups", { q: term, limit: 8 }) : null);
  const rows = itemsOf(data);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  if (value) {
    return (
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#F1F0F5] py-1 pl-3 pr-1 text-sm text-[#151035]">
        <span className="truncate">{label || value}</span>
        {!disabled && <button type="button" onClick={() => onChange("", null)} aria-label="Remove this startup" className={`inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white ${focusRing}`}><X className="h-3.5 w-3.5" aria-hidden="true" /></button>}
      </span>
    );
  }
  return (
    <div ref={box} className="relative">
      <Input id={id} value={q} disabled={disabled} placeholder={placeholder} autoComplete="off" role="combobox" aria-expanded={open && term.length >= 2} aria-controls={`${id}-list`}
        onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} />
      {open && term.length >= 2 && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-[10px] border border-[#E3E0EE] bg-white py-1 shadow-lg">
          {loading && <li className="px-3 py-2 text-sm text-ttfc-muted">Searching…</li>}
          {error && <li className="px-3 py-2 text-sm text-[#B91C1C]">{error.message}</li>}
          {!loading && !error && !rows.length && <li className="px-3 py-2 text-sm text-ttfc-muted">No startup called that yet. Add it in Startup directory.</li>}
          {rows.map((s) => (
            <li key={idOf(s)} role="option" aria-selected="false">
              <button type="button" className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-[#F6F5FA]"
                onClick={() => { onChange(valueKey === "slug" ? s.slug : idOf(s), s); setQ(""); setOpen(false); }}>
                <span className="font-semibold text-[#151035]">{s.name}</span>
                <span className="text-xs text-ttfc-muted">{[s.slug, s.city, s.province].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Save draft · Stage · Publish for one StartupStory content document (the proxy's save → staging → live).
 * `onSave()` saves and returns the saved document (or null); `onChanged()` reloads the list after a step.
 */
export function CmsFlowButtons({ type, doc, dirty, canEdit, onSave, onChanged, what = "it", busy: outerBusy = false }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  if (!canEdit) return <span className="text-xs text-ttfc-muted">Editors and admins change this.</span>;
  // Unpublish (editors, POST /cms-ss/:type/:id/unpublish): off the site, kept as a draft. Not for the two singletons.
  const canUnpublish = !!doc && !doc.unpublished && !["ssHome", "ssSettings"].includes(type);
  const staged = !!doc?.staged && !doc?.hasDraft && !dirty;
  const save = async () => { setBusy("save"); try { const out = await onSave(); if (out) toast.success("Saved. Not on startupstory.ca yet."); return out; } finally { setBusy(""); } };
  const stage = async () => {
    const saved = dirty || !doc ? await onSave() : doc;
    if (!saved) return;
    setBusy("stage");
    try { await ssApi.cmsStage(type, idOf(saved)); toast.success("Sent to staging. Publish it when it looks right."); onChanged?.(); }
    catch (err) { toast.error(err); } finally { setBusy(""); }
  };
  const off = !!busy || outerBusy;
  return (
    <>
      {doc && <ChangeBadge doc={doc} />}
      <Button size="sm" loading={busy === "save"} disabled={off || !dirty} onClick={save}>Save draft</Button>
      <Button size="sm" variant={staged ? "secondary" : "primary"} icon={Send} loading={busy === "stage"} disabled={off || (!dirty && !!doc && !doc.hasDraft)} onClick={stage}>Stage</Button>
      <Button size="sm" variant={staged ? "primary" : "secondary"} icon={Upload} disabled={off || !staged} onClick={() => setConfirm(true)}>Publish</Button>
      {canUnpublish && <Button size="sm" variant="ghost" disabled={off} onClick={() => setConfirmOff(true)}>Unpublish</Button>}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} tone="default" confirmLabel="Publish" title={`Publish ${what}?`} body="The staged version goes on startupstory.ca."
        onConfirm={async () => { await ssApi.cmsPublish(type, idOf(doc)); toast.success("Published."); onChanged?.(); }} />
      <ConfirmDialog open={confirmOff} onClose={() => setConfirmOff(false)} confirmLabel="Unpublish" title={`Unpublish ${what}?`} body="It comes off startupstory.ca and is kept here as a draft."
        onConfirm={async () => { await ssApi.cmsUnpublish(type, idOf(doc)); toast.success("Unpublished."); onChanged?.(); }} />
    </>
  );
}

/** An ordered list of stories (ids) picked from `stories`: add, remove, move up and down. */
export function StoryListPicker({ value = [], stories = [], onChange, disabled, max = 12, label = "Add a story" }) {
  const byId = Object.fromEntries(stories.map((s) => [idOf(s), s]));
  const move = (i, by) => { const a = value.slice(); const j = i + by; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  return (
    <div className="flex flex-col gap-1.5">
      {value.map((id, i) => (
        <div key={id} className="flex items-center gap-1.5 rounded-[9px] border border-[#E3E0EE] bg-white px-2.5 py-1.5 text-sm">
          <span className="w-5 text-xs tabular-nums text-ttfc-muted">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{byId[id]?.title || id}</span>
          {!disabled && <>
            <Button size="sm" variant="ghost" icon={ArrowUp} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} />
            <Button size="sm" variant="ghost" icon={ArrowDown} aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
            <Button size="sm" variant="ghost" icon={X} aria-label="Remove" onClick={() => onChange(value.filter((x) => x !== id))} />
          </>}
        </div>
      ))}
      {!disabled && value.length < max && (
        <Select aria-label={label} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
          <option value="">{label}…</option>
          {stories.filter((s) => !value.includes(idOf(s))).map((s) => <option key={idOf(s)} value={idOf(s)}>{s.title || idOf(s)}</option>)}
        </Select>
      )}
    </div>
  );
}
