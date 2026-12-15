import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { api } from "../api";
import { useToast } from "../toastContext";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Field, Input, LoadingState, PageHeader, Select, Switch, Textarea } from "../ui";
import { CmsBanners } from "./CmsParts";
import { ChangeBadge, PublishFlow } from "./workflow";
import useCmsStatus from "./useCmsStatus";
import { ONSITE_STAGING, leaveOnsitePage, onsitePagePath, onsiteUnsaved } from "./onsiteSite";

/* =========================================================
   Admin › Website › ON:SITE pages (Dec 14 2026). The owner: "All existing production content needs to be used
   somewhere. Create the space for this in admin." The pages of the sister site meetonsite.com (ON:SITE × The Tech
   Festival). Each page is one "brandPage" document (backend services/cmsSchema.js cleanBrandSections) made of
   sections; a section is either shown on the site or held. It starts from the content of the previous
   meetonsite.com (src/data/onsitePages.json): rewritten to the December 2026 partner guide; old terms the guide does not cover
   (deposit, refunds, cancellation, old forms) arrive held, with the reason, so nothing out of date goes public by accident.
   No TTFC page reads this type. Saved, sent to staging and published like every other content change.
========================================================= */

const BRAND = "onsite";
const SITE = "https://meetonsite.com";
// Where staff check a page before the domain moves to the new site: ON:SITE's own staging (sign-in needed).
const STAGING_SITE = ONSITE_STAGING;
// Lists are edited as lines of text. A table row and a "value | label" pair use " | " between cells.
const lines = (a) => (a || []).join("\n");
const unlines = (t) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
const cells = (t) => String(t).split("|").map((x) => x.trim());
const formOf = (s) => ({
  id: s.id || "", live: s.status === "live", note: s.note || "", eyebrow: s.eyebrow || "", heading: s.heading || "",
  body: lines(s.body), items: lines(s.items), fields: lines(s.fields),
  table: (s.table || []).map((r) => (Array.isArray(r) ? r : r.cells || []).join(" | ")).join("\n"),
  stats: (s.stats || []).map((x) => `${x.value || ""} | ${x.label || ""}`).join("\n"),
  links: (s.links || []).map((x) => `${x.label || ""} | ${x.href || ""}`).join("\n"),
  cards: (s.cards || []).map((c) => ({ kicker: c.kicker || "", title: c.title || "", text: lines(c.text), items: lines(c.items) })),
  faqs: (s.faqs || []).map((f) => ({ q: f.q || "", a: lines(f.a) })),
});
const bodyOf = (s) => ({
  id: s.id, status: s.live ? "live" : "hold", note: s.note.trim(), eyebrow: s.eyebrow.trim(), heading: s.heading.trim(),
  body: unlines(s.body), items: unlines(s.items), fields: unlines(s.fields),
  table: unlines(s.table).map(cells),
  stats: unlines(s.stats).map((l) => { const [value, ...rest] = cells(l); return { value, label: rest.join(" | ") }; }),
  links: unlines(s.links).map((l) => { const [label, href = ""] = cells(l); return { label, href }; }),
  cards: s.cards.map((c) => ({ kicker: c.kicker.trim(), title: c.title.trim(), text: unlines(c.text), items: unlines(c.items) })),
  faqs: s.faqs.map((f) => ({ q: f.q.trim(), a: unlines(f.a) })),
});
const plain = (p) => ({ title: p?.title || "", sections: (p?.sections || []).map(formOf) });
const newId = (slug, sections) => { let n = sections.length + 1; while (sections.some((s) => s.id === `${slug}-${n}`)) n += 1; return `${slug}-${n}`; };

/* `editor`: opened by an ON:SITE editor (brand/BrandPanel.jsx), who can't see TTFC's waiting changes. */
export default function OnsitePages({ editor = false }) {
  const toast = useToast();
  const { configured } = useCmsStatus();
  const readOnly = configured === false;

  const [builtIn, setBuiltIn] = useState(null);   // the previous site's content, loaded on demand (it is large)
  const [docs, setDocs] = useState(undefined);    // saved pages by address
  const [loadError, setLoadError] = useState(null);
  // The page is in the address (/admin/content/onsite/faqs), so the left pane and links can open it.
  const { slug: param } = useParams();
  const slug = param || "home";
  const navigate = useNavigate();
  const [base, setBase] = useState(plain(null));
  const [form, setForm] = useState(plain(null));
  const [open, setOpen] = useState(null);         // the section being edited
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);   // "stage" | "publish"

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [data, list] = await Promise.all([import("../../data/onsitePages.json"), api.get("/cms/brandPage?drafts=1")]);
      setBuiltIn((data.default || data).pages);
      setDocs(Object.fromEntries((Array.isArray(list) ? list : []).filter((d) => d.brand === BRAND).map((d) => [d.slug, d])));
    } catch (e) { setLoadError(e); setDocs({}); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // The landing page ("home") has a fixed layout: the site finds each section by its id, so its sections can be
  // edited and switched off, not added, removed or reordered.
  const isHome = slug === "home";
  const address = isHome ? `${SITE}/` : `${SITE}/${slug}`;
  const doc = docs?.[slug] || null;
  const source = useMemo(() => doc || (builtIn || []).find((p) => p.slug === slug) || null, [doc, builtIn, slug]);
  useEffect(() => { const p = plain(source); setForm(p); setBase(p); setOpen(null); }, [source]);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  useEffect(() => { onsiteUnsaved.dirty = dirty; return () => { onsiteUnsaved.dirty = false; }; }, [dirty]);
  const save = useCallback(async () => {
    setSaving(true);
    try {
      const body = { title: form.title.trim(), sections: form.sections.map(bodyOf) };
      const out = doc ? await api.patch(`/cms/brandPage/${doc._id}?draft=1`, body) : await api.post("/cms/brandPage?draft=1", { brand: BRAND, slug, ...body });
      setDocs((d) => ({ ...d, [slug]: out }));
      return out;
    } catch (e) { toast.error(e); return null; } finally { setSaving(false); }
  }, [form, doc, slug, toast]);

  const move = async (step) => {
    const saved = dirty || !doc ? await save() : doc;
    if (!saved) throw new Error("Your changes couldn't be saved, so nothing was sent.");
    await api.post(`/cms/brandPage/${saved._id}/${step}`);
    toast.success(step === "stage" ? "Sent to staging. Publish it when you're happy." : "Published. It's on meetonsite.com within a few minutes.");
    await load();
  };

  const setSec = (i, patch) => setForm((f) => ({ ...f, sections: f.sections.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const moveSec = (i, by) => setForm((f) => {
    const sections = f.sections.slice(); const j = i + by;
    if (j < 0 || j >= sections.length) return f;
    [sections[i], sections[j]] = [sections[j], sections[i]];
    return { ...f, sections };
  });
  const setRow = (i, key, k, patch) => setSec(i, { [key]: form.sections[i][key].map((c, j) => (j === k ? { ...c, ...patch } : c)) });
  const pick = (next) => { if (!leaveOnsitePage()) return; onsiteUnsaved.dirty = false; navigate(onsitePagePath(next)); };

  if (docs === undefined) return <LoadingState />;
  if (loadError && loadError.status !== 404 && !builtIn) return <ErrorState error={loadError} onRetry={load} />;

  const shown = form.sections.filter((s) => s.live).length;
  return (
    <div>
      <PageHeader
        title="ON:SITE pages"
        description="The pages of meetonsite.com (ON:SITE × The Tech Festival). Each section is either shown on the site or held. Nothing reaches visitors until you publish; sending to staging here only marks it ready for review."
        status={doc && <ChangeBadge doc={doc} />}
        actions={(
          <PublishFlow dirty={dirty} hasDraft={!!(doc && doc.hasDraft)} staged={!!(doc && doc.staged)} busy={saving ? "save" : ""} disabled={readOnly} stagingHref={isHome ? `${STAGING_SITE}/` : `${STAGING_SITE}/${slug}`}
            onSave={() => save().then((ok) => { if (ok) toast.success("Saved. It isn't on the website yet."); })}
            onStage={() => setConfirm("stage")} onPublish={() => setConfirm("publish")} />
        )}
      />
      {editor
        ? readOnly && <p role="status" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">Editing is switched off for now. You can still read everything below.</p>
        : <CmsBanners configured={configured} />}

      <div className="max-w-3xl space-y-5">
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Page">
              {(id) => (
                <Select id={id} value={slug} onChange={(e) => pick(e.target.value)}>
                  {(builtIn || []).map((p) => <option key={p.slug} value={p.slug}>{p.title}{docs[p.slug] ? "" : " (not saved yet)"}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Page title" hint={`Address: ${address}`}>{(id) => <Input id={id} value={form.title} maxLength={160} disabled={readOnly} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />}</Field>
          </div>
          <p className="mt-3 text-sm text-ttfc-muted">
            {shown} of {form.sections.length} sections are shown on the site. {!doc && (isHome ? "These are the words on the landing page today. " : "This is the content from the previous meetonsite.com; the site already shows the sections marked Shown. ")}
            {isHome ? "The landing page's layout is fixed: change the words, cards and buttons, or switch a section off to hide it. Put *asterisks* around words to highlight them. Each section's note says what goes where." : "A page with no shown sections has no address on the site."}
          </p>
          {/* Always there for staff (Dec 15 2026, the owner: "why can I not see onsite staging link?"): the header's
              "Check on staging" only shows while a page waits on staging. Not for an ON:SITE editor: the staging
              site needs a Vercel sign-in they don't have. */}
          {!editor && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ttfc-line pt-3 text-sm">
              <a href={isHome ? `${STAGING_SITE}/` : `${STAGING_SITE}/${slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ttfc-pink hover:underline">
                Open this page on the staging site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <span className="text-xs text-ttfc-muted">Needs your Vercel sign-in. It shows what is published: changes appear there after Publish.</span>
            </p>
          )}
        </Card>

        {form.sections.map((s, i) => (
          <Card key={s.id || i}>
            <div className="flex items-center gap-2">
              <button type="button" className="min-w-0 flex-1 truncate text-left text-base font-semibold" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {(s.heading || s.eyebrow || s.body.split("\n")[0] || s.id.replace(/^home-/, "") || "Untitled section").replace(/\*/g, "")}
              </button>
              <Badge tone={s.live ? "good" : "warn"}>{s.live ? "Shown" : "Held"}</Badge>
              {!isHome && <>
                <Button size="sm" variant="ghost" icon={ArrowUp} disabled={readOnly || i === 0} onClick={() => moveSec(i, -1)} aria-label="Move up" />
                <Button size="sm" variant="ghost" icon={ArrowDown} disabled={readOnly || i === form.sections.length - 1} onClick={() => moveSec(i, 1)} aria-label="Move down" />
                <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => { if (window.confirm("Remove this section from the page?")) { setForm((f) => ({ ...f, sections: f.sections.filter((_, j) => j !== i) })); setOpen(null); } }} aria-label="Remove this section" />
              </>}
            </div>
            {s.note && <p className="mt-2 text-sm text-ttfc-muted">{s.note}</p>}
            {open === i && (
              <div className="mt-4 space-y-4">
                <Switch checked={s.live} disabled={readOnly} onChange={(v) => setSec(i, { live: v })} label="Show on the site" description="Off = held: kept here, never shown to visitors." />
                <Field label="Note for staff" hint="Why it is held, or what to check. Never shown on the site.">{(id) => <Input id={id} value={s.note} maxLength={400} disabled={readOnly} onChange={(e) => setSec(i, { note: e.target.value })} />}</Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Small label" hint="Above the heading. Optional.">{(id) => <Input id={id} value={s.eyebrow} maxLength={160} disabled={readOnly} onChange={(e) => setSec(i, { eyebrow: e.target.value })} />}</Field>
                  <Field label="Heading">{(id) => <Input id={id} value={s.heading} maxLength={400} disabled={readOnly} onChange={(e) => setSec(i, { heading: e.target.value })} />}</Field>
                </div>
                <Field label="Text" hint="One paragraph per line.">{(id) => <Textarea id={id} rows={4} value={s.body} disabled={readOnly} onChange={(e) => setSec(i, { body: e.target.value })} />}</Field>
                <Field label="Bullet points" hint="One per line.">{(id) => <Textarea id={id} rows={3} value={s.items} disabled={readOnly} onChange={(e) => setSec(i, { items: e.target.value })} />}</Field>

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-ttfc-text/90">Cards</p>
                  <div className="space-y-3">
                    {s.cards.map((c, k) => (
                      <div key={k} className="space-y-2 rounded-lg border border-ttfc-contrast/10 p-3">
                        <div className="flex gap-2">
                          <Input aria-label="Card label" placeholder="Label (optional)" value={c.kicker} disabled={readOnly} onChange={(e) => setRow(i, "cards", k, { kicker: e.target.value })} />
                          <Input aria-label="Card title" placeholder="Title" value={c.title} disabled={readOnly} onChange={(e) => setRow(i, "cards", k, { title: e.target.value })} />
                          <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => setSec(i, { cards: s.cards.filter((_, j) => j !== k) })} aria-label="Remove this card" />
                        </div>
                        <Textarea aria-label="Card text" placeholder="Text, one paragraph per line" rows={2} value={c.text} disabled={readOnly} onChange={(e) => setRow(i, "cards", k, { text: e.target.value })} />
                        <Textarea aria-label="Card bullet points" placeholder="Bullet points, one per line" rows={2} value={c.items} disabled={readOnly} onChange={(e) => setRow(i, "cards", k, { items: e.target.value })} />
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" icon={Plus} disabled={readOnly || s.cards.length >= 40} onClick={() => setSec(i, { cards: [...s.cards, { kicker: "", title: "", text: "", items: "" }] })}>Add a card</Button>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-ttfc-text/90">Questions and answers</p>
                  <div className="space-y-3">
                    {s.faqs.map((f, k) => (
                      <div key={k} className="space-y-2 rounded-lg border border-ttfc-contrast/10 p-3">
                        <div className="flex gap-2">
                          <Input aria-label="Question" placeholder="Question" value={f.q} disabled={readOnly} onChange={(e) => setRow(i, "faqs", k, { q: e.target.value })} />
                          <Button size="sm" variant="ghost" icon={Trash2} disabled={readOnly} onClick={() => setSec(i, { faqs: s.faqs.filter((_, j) => j !== k) })} aria-label="Remove this question" />
                        </div>
                        <Textarea aria-label="Answer" placeholder="Answer, one paragraph per line" rows={3} value={f.a} disabled={readOnly} onChange={(e) => setRow(i, "faqs", k, { a: e.target.value })} />
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" icon={Plus} disabled={readOnly || s.faqs.length >= 60} onClick={() => setSec(i, { faqs: [...s.faqs, { q: "", a: "" }] })}>Add a question</Button>
                  </div>
                </div>

                <Field label="Table" hint="One row per line, cells separated by | . The first row is the header.">{(id) => <Textarea id={id} rows={3} value={s.table} disabled={readOnly} onChange={(e) => setSec(i, { table: e.target.value })} />}</Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Numbers" hint="One per line: 150+ | hosted buyers">{(id) => <Textarea id={id} rows={2} value={s.stats} disabled={readOnly} onChange={(e) => setSec(i, { stats: e.target.value })} />}</Field>
                  <Field label="Buttons" hint="One per line: Words | /faqs or https://…">{(id) => <Textarea id={id} rows={2} value={s.links} disabled={readOnly} onChange={(e) => setSec(i, { links: e.target.value })} />}</Field>
                </div>
                {s.fields && <Field label="Form questions (kept for reference)" hint="From the old application forms. Not shown on the site.">{(id) => <Textarea id={id} rows={3} value={s.fields} disabled={readOnly} onChange={(e) => setSec(i, { fields: e.target.value })} />}</Field>}
              </div>
            )}
          </Card>
        ))}
        {!isHome && <Button icon={Plus} disabled={readOnly || form.sections.length >= 80} onClick={() => { setForm((f) => ({ ...f, sections: [...f.sections, formOf({ id: newId(slug, f.sections), status: "hold" })] })); setOpen(form.sections.length); }}>Add a section</Button>}
      </div>

      <ConfirmDialog
        open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => move(confirm)} tone="default"
        title={confirm === "publish" ? `Publish “${form.title}” to meetonsite.com?` : `Send “${form.title}” to staging?`}
        confirmLabel={confirm === "publish" ? "Publish to live" : "Send to staging"}
        body={confirm === "publish"
          ? `The ${shown} shown section${shown === 1 ? "" : "s"} of this page go on meetonsite.com for all visitors. Held sections stay off the site.`
          : `${dirty ? "Your changes are saved, then the" : "The"} page is marked ready for review. The live website doesn't change.`}
      />
    </div>
  );
}
