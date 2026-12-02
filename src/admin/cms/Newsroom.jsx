import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { api } from "../api";
import { useToast } from "../toastContext";
import { Button, Card, ConfirmDialog, ErrorState, Field, Input, LoadingState, PageHeader } from "../ui";
import { CmsBanners } from "./CmsParts";
import { ChangeBadge, PublishFlow } from "./workflow";
import { stagingUrl } from "./workflowState";
import useCmsStatus from "./useCmsStatus";
import { useAutosave } from "./useAutosave";
import { AutosaveNote } from "./AutosaveNote";
import { PRESS } from "../../data/press";

/* =========================================================
   Admin › Website › Newsroom (Dec 1 2026). The owner: "I want to be able to edit everything on the current
   website from the admin panel." The Newsroom page's press releases and coverage, newest first: add, change,
   remove and reorder them. One "newsroom" document (backend services/cmsSchema.js cleanPressItems), saved as a
   draft, sent to staging, then published like every other content change. Until the first save the website
   shows its built-in list (src/data/press.js), which is what this editor starts from.
========================================================= */

const KINDS = ["Press release", "Media advisory", "Media coverage"];
const blank = () => ({ date: new Date().toISOString().slice(0, 10), kind: "Press release", source: "", title: "", url: "", read: "", coverage: [], reach: "" });
const rowOf = (x) => ({
  date: x.date || "", kind: x.kind || "Press release", source: x.source || "", title: x.title || "", url: x.url || "", read: x.read || "",
  coverage: (x.coverage || []).map((c) => ({ name: c.name || "", url: c.url || "" })), reach: x.reach || "",
});
const plain = (d) => ({ items: (d && Array.isArray(d.items) && d.items.length ? d.items : PRESS).map(rowOf) });
const toBody = (f) => ({
  items: f.items.map((x) => ({
    date: x.date, kind: x.kind.trim(), source: x.source.trim(), title: x.title.trim(), url: x.url.trim(), read: x.read.trim() || null,
    coverage: x.coverage.filter((c) => c.name.trim() || c.url.trim()).map((c) => ({ name: c.name.trim(), url: c.url.trim() })), reach: x.reach.trim() || null,
  })),
});

export default function Newsroom() {
  const toast = useToast();
  const { configured } = useCmsStatus();
  const readOnly = configured === false;

  const [doc, setDoc] = useState(undefined);      // undefined: loading; null: none yet (the website's built-in list)
  const [loadError, setLoadError] = useState(null);
  const [base, setBase] = useState(plain(null));
  const [form, setForm] = useState(plain(null));
  const formRef = useRef(form);
  formRef.current = form;

  const adopt = useCallback((d) => { const p = plain(d); setForm(p); setBase(p); setDoc(d || null); }, []);
  const load = useCallback(async () => {
    setLoadError(null);
    try { const list = await api.get("/cms/newsroom?drafts=1"); adopt((Array.isArray(list) ? list : [])[0] || null); }
    catch (e) { setLoadError(e); setDoc(null); }
  }, [adopt]);
  useEffect(() => { load(); }, [load]);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const [saving, setSaving] = useState(false);
  const save = useCallback(async ({ auto = false } = {}) => {
    const sent = formRef.current;
    if (JSON.stringify(sent) === JSON.stringify(base)) return false;
    if (!auto) setSaving(true);
    try {
      const body = toBody(sent);
      const list = await api.get("/cms/newsroom?drafts=1");
      const latest = (Array.isArray(list) ? list : [])[0] || null;
      const out = latest ? await api.patch("/cms/newsroom/newsroom?draft=1", body) : await api.post("/cms/newsroom?draft=1", body);
      adopt(out);
      return true;
    } catch (e) {
      if (auto) throw e;
      toast.error(e); return false;
    } finally { if (!auto) setSaving(false); }
  }, [base, adopt, toast]);
  const auto = useAutosave({ value: doc === undefined ? "" : JSON.stringify(form), save, enabled: doc !== undefined && !readOnly });

  const [confirm, setConfirm] = useState(null);   // "stage" | "publish"
  const move = async (step) => {
    if (dirty && !(await save())) throw new Error("Your changes couldn't be saved, so nothing was sent.");
    auto.markSaved();
    await api.post(`/cms/newsroom/newsroom/${step}`);
    toast.success(step === "stage" ? "Sent to staging. Check the Newsroom there, then publish." : "Published. It's on the website within a minute.");
    await load();
  };

  const setItem = (i, patch) => setForm((f) => ({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const moveItem = (i, by) => setForm((f) => {
    const items = f.items.slice(); const j = i + by;
    if (j < 0 || j >= items.length) return f;
    [items[i], items[j]] = [items[j], items[i]];
    return { ...f, items };
  });
  const setCov = (i, k, patch) => setItem(i, { coverage: form.items[i].coverage.map((c, j) => (j === k ? { ...c, ...patch } : c)) });

  if (doc === undefined) return <LoadingState />;
  if (loadError && !doc && loadError.status !== 404) return <ErrorState error={loadError} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Newsroom"
        description="The press releases and coverage on the Newsroom page, newest first. Nothing reaches visitors until you send it to staging and publish."
        status={doc && <ChangeBadge doc={doc} />}
        actions={(
          <PublishFlow dirty={dirty} hasDraft={!!(doc && doc.hasDraft)} staged={!!(doc && doc.staged)} busy={saving ? "save" : ""} disabled={readOnly} stagingHref={stagingUrl("/news")}
            onSave={() => save().then((ok) => { if (ok) { auto.markSaved(); toast.success("Saved. It isn't on the website yet."); } })}
            onStage={() => setConfirm("stage")} onPublish={() => setConfirm("publish")}>
            <AutosaveNote auto={auto} />
          </PublishFlow>
        )}
      />
      <CmsBanners configured={configured} />

      <div className="max-w-2xl space-y-5">
        {!doc && <p className="text-sm text-ttfc-muted">This is the list the website shows now. Change it here; the website keeps showing it until you publish.</p>}
        {form.items.map((x, i) => (
          <Card key={i}>
            <div className="mb-3 flex items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{x.title || "New item"}</h2>
              <Button size="sm" variant="ghost" icon={ArrowUp} disabled={readOnly || i === 0} onClick={() => moveItem(i, -1)} aria-label="Move up" />
              <Button size="sm" variant="ghost" icon={ArrowDown} disabled={readOnly || i === form.items.length - 1} onClick={() => moveItem(i, 1)} aria-label="Move down" />
              <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }))} aria-label={`Remove ${x.title || "this item"}`} />
            </div>
            <div className="space-y-4">
              <Field label="Title">{(id) => <Input id={id} value={x.title} maxLength={300} disabled={readOnly} onChange={(e) => setItem(i, { title: e.target.value })} />}</Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Date">{(id) => <Input id={id} type="date" value={x.date} disabled={readOnly} onChange={(e) => setItem(i, { date: e.target.value })} />}</Field>
                <Field label="Kind" hint="Shown as the chip on the card.">
                  {(id) => (
                    <>
                      <Input id={id} list={`kinds-${i}`} value={x.kind} maxLength={60} disabled={readOnly} onChange={(e) => setItem(i, { kind: e.target.value })} />
                      <datalist id={`kinds-${i}`}>{KINDS.map((k) => <option key={k} value={k} />)}</datalist>
                    </>
                  )}
                </Field>
                <Field label="Source">{(id) => <Input id={id} value={x.source} maxLength={160} disabled={readOnly} onChange={(e) => setItem(i, { source: e.target.value })} placeholder="EIN Presswire" />}</Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <Field label="Link" hint="Full https:// address of the release or article.">{(id) => <Input id={id} type="url" value={x.url} disabled={readOnly} onChange={(e) => setItem(i, { url: e.target.value })} />}</Field>
                <Field label="Link words" hint="Empty = Read the release →">{(id) => <Input id={id} value={x.read} maxLength={60} disabled={readOnly} onChange={(e) => setItem(i, { read: e.target.value })} />}</Field>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-semibold text-ttfc-text/90">Picked up by</p>
                <div className="space-y-2">
                  {x.coverage.map((c, k) => (
                    <div key={k} className="flex gap-2">
                      <Input aria-label="Name" value={c.name} placeholder="Name" disabled={readOnly} onChange={(e) => setCov(i, k, { name: e.target.value })} />
                      <Input aria-label="Link" type="url" value={c.url} placeholder="https://" disabled={readOnly} onChange={(e) => setCov(i, k, { url: e.target.value })} />
                      <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => setItem(i, { coverage: x.coverage.filter((_, j) => j !== k) })} aria-label={`Remove ${c.name || "this place"}`} />
                    </div>
                  ))}
                  <Button size="sm" variant="ghost" icon={Plus} disabled={readOnly || x.coverage.length >= 12} onClick={() => setItem(i, { coverage: [...x.coverage, { name: "", url: "" }] })}>Add a place that ran it</Button>
                </div>
              </div>
              <Field label="And the rest" hint={'Ends the "Picked up by" line, e.g. 900+ news sites. Optional.'}>{(id) => <Input id={id} value={x.reach} maxLength={80} disabled={readOnly} onChange={(e) => setItem(i, { reach: e.target.value })} />}</Field>
            </div>
          </Card>
        ))}
        <Button icon={Plus} disabled={readOnly || form.items.length >= 100} onClick={() => setForm((f) => ({ ...f, items: [blank(), ...f.items] }))}>Add a press release or article</Button>
      </div>

      <ConfirmDialog
        open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => move(confirm)} tone="default"
        title={confirm === "publish" ? "Publish the Newsroom to the live website?" : "Send the Newsroom to staging?"}
        confirmLabel={confirm === "publish" ? "Publish to live" : "Send to staging"}
        body={confirm === "publish"
          ? "The Newsroom list goes on thetechfestival.com, for all visitors, within about a minute."
          : `${dirty ? "Your changes are saved, then the" : "The"} Newsroom list shows on the staging site for review. The live website doesn't change.`}
      />
    </div>
  );
}
