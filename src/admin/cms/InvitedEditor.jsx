import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useToast } from "../toastContext";
import { Button, Field, Input, Textarea } from "../ui";
import { uploadImage } from "./imageUpload";

/* =========================================================
   An event's "Who's invited" (Admin › Event pages, Dec 1 2026; the owner: "I want to be able to edit everything on
   the current website from the admin panel"). Groups (the tabs on the page) › categories › organisations, each
   with a logo (uploaded, or a link) or shown by name; "Name under the logo" for bodies that share one logo
   (a government's). Shown on the event page while it has no partners of its own. Saved on the event
   (backend cmsSchema.js cleanInvited) with the rest of the page.
========================================================= */

const swap = (list, i, by) => {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = list.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

function OrgRow({ o, onChange, onRemove, onMove, first, last, disabled }) {
  const toast = useToast();
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const upload = async (f) => {
    if (!f) return;
    setBusy(true);
    try { const out = await uploadImage(f, { kind: "logo", standard: true }); onChange({ logo: out.url }); if (out.warning) toast.success(out.warning); }
    catch (e) { toast.error(e); } finally { setBusy(false); if (file.current) file.current.value = ""; }
  };
  return (
    <li className="grid items-center gap-2 rounded-lg border border-ttfc-line p-2 sm:grid-cols-[64px_1fr_auto]">
      <div className="flex h-10 w-16 items-center justify-center overflow-hidden rounded bg-white">
        {o.logo ? <img src={o.logo} alt="" className="max-h-9 max-w-[60px] object-contain" /> : <span className="text-[10px] text-ttfc-dim">Name only</span>}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Input aria-label="Organisation name" value={o.name} placeholder="Organisation" disabled={disabled} onChange={(e) => onChange({ name: e.target.value })} />
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label={`${o.name || "Organisation"} logo link`} className="min-w-0 flex-1" value={o.logo} placeholder="Logo: upload, or paste an https:// link" disabled={disabled} onChange={(e) => onChange({ logo: e.target.value })} />
          <input ref={file} type="file" accept="image/*" className="sr-only" aria-label={`Upload a logo for ${o.name || "this organisation"}`} disabled={disabled || busy} onChange={(e) => upload(e.target.files?.[0])} />
          <Button size="sm" variant="ghost" icon={ImagePlus} disabled={disabled || busy} onClick={() => file.current?.click()}>{busy ? "Uploading…" : "Upload"}</Button>
          {o.logo && <Button size="sm" variant="ghost" icon={X} disabled={disabled} onClick={() => onChange({ logo: "", named: false })} aria-label="Remove the logo" />}
          {o.logo && (
            <label className="flex items-center gap-1.5 text-xs text-ttfc-muted">
              <input type="checkbox" className="accent-[#D6308C]" checked={o.named} disabled={disabled} onChange={(e) => onChange({ named: e.target.checked })} /> Name under the logo
            </label>
          )}
        </div>
      </div>
      <div className="flex gap-1 sm:flex-col">
        <Button size="sm" variant="ghost" icon={ArrowUp} disabled={disabled || first} onClick={() => onMove(-1)} aria-label="Move up" />
        <Button size="sm" variant="ghost" icon={ArrowDown} disabled={disabled || last} onClick={() => onMove(1)} aria-label="Move down" />
        <Button size="sm" variant="ghost" icon={Trash2} disabled={disabled} onClick={onRemove} aria-label={`Remove ${o.name || "this organisation"}`} />
      </div>
    </li>
  );
}

export default function InvitedEditor({ form, setForm, disabled }) {
  const groups = form.invited || [];
  const [tab, setTab] = useState(0);
  const g = groups[Math.min(tab, groups.length - 1)];
  const gi = Math.min(tab, groups.length - 1);
  const setGroups = (fn) => setForm((f) => ({ ...f, invited: fn(f.invited || []) }));
  const setGroup = (i, patch) => setGroups((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setCats = (fn) => setGroup(gi, { cats: fn(g.cats) });
  const setCat = (ci, patch) => setCats((cats) => cats.map((c, j) => (j === ci ? { ...c, ...patch } : c)));
  const setOrgs = (ci, fn) => setCat(ci, { orgs: fn(g.cats[ci].orgs) });

  return (
    <div className="grid gap-4">
      <p className="text-sm text-ttfc-muted">The organisations on the event page's “Who's invited”, shown while the event has no partners of its own. Each group is a tab on the page. Leave the list empty to hide the section.</p>
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Groups">
        {groups.map((x, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === gi}
            className={`rounded-full border px-3 py-1 text-[13px] ${i === gi ? "border-[#D6308C] bg-[#FDF2F8] font-semibold text-ttfc-text" : "border-ttfc-line text-ttfc-muted"}`}
            onClick={() => setTab(i)}>{x.title || "Untitled group"}</button>
        ))}
        <Button size="sm" variant="ghost" icon={Plus} disabled={disabled || groups.length >= 12} onClick={() => { setGroups((list) => [...list, { title: "", cats: [{ title: "", orgs: [] }] }]); setTab(groups.length); }}>Add a group</Button>
      </div>
      {g && (
        <div className="grid gap-4 rounded-xl border border-ttfc-line p-4">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Group (tab) name" className="min-w-0 flex-1">{(id) => <Input id={id} value={g.title} maxLength={80} disabled={disabled} onChange={(e) => setGroup(gi, { title: e.target.value })} />}</Field>
            <Button size="sm" variant="ghost" icon={ArrowUp} disabled={disabled || gi === 0} onClick={() => { setGroups((l) => swap(l, gi, -1)); setTab(gi - 1); }} aria-label="Move this group left" />
            <Button size="sm" variant="ghost" icon={ArrowDown} disabled={disabled || gi === groups.length - 1} onClick={() => { setGroups((l) => swap(l, gi, 1)); setTab(gi + 1); }} aria-label="Move this group right" />
            <Button size="sm" variant="ghost" icon={Trash2} disabled={disabled} onClick={() => { setGroups((l) => l.filter((_, j) => j !== gi)); setTab(Math.max(0, gi - 1)); }}>Remove group</Button>
          </div>
          {g.cats.map((c, ci) => (
            <div key={ci} className="grid gap-2 rounded-lg bg-ttfc-ink/20 p-3">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Category" className="min-w-0 flex-1">{(id) => <Input id={id} value={c.title} maxLength={80} disabled={disabled} onChange={(e) => setCat(ci, { title: e.target.value })} />}</Field>
                <Button size="sm" variant="ghost" icon={ArrowUp} disabled={disabled || ci === 0} onClick={() => setCats((l) => swap(l, ci, -1))} aria-label="Move category up" />
                <Button size="sm" variant="ghost" icon={ArrowDown} disabled={disabled || ci === g.cats.length - 1} onClick={() => setCats((l) => swap(l, ci, 1))} aria-label="Move category down" />
                <Button size="sm" variant="ghost" icon={Trash2} disabled={disabled} onClick={() => setCats((l) => l.filter((_, j) => j !== ci))} aria-label={`Remove ${c.title || "this category"}`} />
              </div>
              <ul className="grid gap-2">
                {c.orgs.map((o, oi) => (
                  <OrgRow key={oi} o={o} disabled={disabled} first={oi === 0} last={oi === c.orgs.length - 1}
                    onChange={(patch) => setOrgs(ci, (l) => l.map((x, j) => (j === oi ? { ...x, ...patch } : x)))}
                    onMove={(by) => setOrgs(ci, (l) => swap(l, oi, by))}
                    onRemove={() => setOrgs(ci, (l) => l.filter((_, j) => j !== oi))} />
                ))}
              </ul>
              <Button size="sm" variant="ghost" icon={Plus} disabled={disabled} onClick={() => setOrgs(ci, (l) => [...l, { name: "", logo: "", named: false }])}>Add an organisation</Button>
            </div>
          ))}
          <Button size="sm" variant="ghost" icon={Plus} disabled={disabled} onClick={() => setCats((l) => [...l, { title: "", orgs: [] }])}>Add a category</Button>
        </div>
      )}
      <Field label="Note under the list" hint="Optional, e.g. that the organisations shown don't imply confirmed attendance.">
        {(id) => <Textarea id={id} rows={2} value={form.invitedNote} maxLength={400} disabled={disabled} onChange={(e) => setForm((f) => ({ ...f, invitedNote: e.target.value }))} />}
      </Field>
    </div>
  );
}
