import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, ImagePlus, Lock, Save, Send, Trash2, Upload } from "lucide-react";
import { useApi } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, Card, ConfirmDialog, Field, Input, PageHeader, Select, Switch, Tabs, Textarea } from "../ui";
import { ChangeBadge } from "../cms/workflow";
import { prepareImage } from "../cms/imageUpload";
import SSRichText from "./SSRichText";
import { ListState, SSPage, StartupPicker, TaxonomySelect } from "./SSParts";
import { useSS } from "./ssContext";
import { useCmsDocs } from "./ssHooks";
import { ssApi } from "./ssApi";
import { cmsPath, idOf, itemsOf, ssPath } from "./ssPaths";
import { FR_STATUSES, SS_SITE, fillSponsor, fromLocalInput, slugify, toLocalInput } from "./ssFormat";
import { storyBody, storyForm, storyMissing, storyState } from "./ssStory";
import { ptToPlain, wordCount } from "./portableText";

/* =========================================================
   StartupStory › Stories › one story (the Story editor).
   Left: the words (title, dek, hero image, body in TipTap, as
   Portable Text), in English or French. Right: where it goes
   (section, publish time, author), the placement label editors
   booked, the French version, the 5x5 cell, linked startups, and
   SEO and social. Saved through the content proxy
   (/cms-ss/story): Save draft keeps it in the
   panel; Stage sends it to the StartupStory staging site; Publish
   puts the staged version on startupstory.ca. Writers save;
   editors and admins stage and publish (the server checks too).
========================================================= */

const nameOf = (d) => d?.name || d?.title || idOf(d);

function Editor() {
  const { id: param } = useParams();
  const isNew = !param || param === "new";
  const navigate = useNavigate();
  const toast = useToast();
  const ss = useSS();
  // The one story (GET /cms-ss/story/:id: the doc plus hasDraft, staged, unpublished, owner, canEdit).
  const one = useApi(isNew ? null : cmsPath("story", param));
  const sections = useCmsDocs("section");
  const authors = useCmsDocs("author");
  const types = useApi(ssPath("/placement-types"));
  const doc = useMemo(() => (isNew || !one.data || idOf(one.data) !== param ? null : one.data), [isNew, one.data, param]);

  const [loadedFor, setLoadedFor] = useState(null);   // which story the form holds ("new" or an id)
  const [base, setBase] = useState(() => storyForm(null));
  const [form, setForm] = useState(() => storyForm(null));
  const [editorKey, setEditorKey] = useState(0);      // a new key reloads the TipTap editors from the form
  const [lang, setLang] = useState("en");
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null);       // "publish" | "delete"
  const heroRef = useRef(null);

  // The form follows the story in the address once it has loaded (and again only when another one is opened).
  const want = isNew ? "new" : doc ? param : null;
  if (want && want !== loadedFor) {
    const f = storyForm(doc);
    setLoadedFor(want); setBase(f); setForm(f); setEditorKey((k) => k + 1); setSlugTouched(!!f.slug); setLang("en");
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setFr = (patch) => setForm((f) => ({ ...f, fr: { ...f.fr, ...patch } }));
  const onTitle = (title) => set({ title, ...(slugTouched || (doc && !doc.unpublished) ? {} : { slug: slugify(title) }) });

  const placementType = itemsOf(types.data).find((t) => t.key === doc?.placementTypeKey);
  const placementLabel = doc?.placementTypeKey ? fillSponsor(placementType?.labelEn || "Sponsored", doc?.sponsorName) : "";
  const missing = storyMissing(form);
  const words = wordCount(ptToPlain(form.body));
  const state = storyState(doc);
  const canStage = ss.can("stories.stage");
  const canPublish = ss.can("stories.publish");
  const canUnpublish = ss.can("stories.unpublish") && !!doc && !doc.unpublished;
  // The server says whether this person may save this story (writers: their own only).
  const readOnly = !!doc && doc.canEdit === false;

  const save = async () => {
    setBusy("save");
    try {
      const body = storyBody(form);
      const out = isNew ? await ssApi.cmsCreate("story", body) : await ssApi.cmsUpdate("story", param, body);
      const savedForm = form;
      setBase(savedForm);
      if (!isNew) one.setData((d) => ({ ...(d || {}), ...out }));
      if (isNew && idOf(out)) { setLoadedFor(idOf(out)); navigate(`/admin/ss/stories/${encodeURIComponent(idOf(out))}`, { replace: true }); }
      return out;
    } catch (err) { toast.error(err); return null; } finally { setBusy(""); }
  };
  const onSave = async () => { if (await save()) toast.success("Saved. It isn't on startupstory.ca yet."); };
  const stage = async () => {
    if (missing.length) { toast.error(`Before staging, add ${missing.join(", ")}.`); return; }
    const saved = dirty || isNew ? await save() : doc;
    if (!saved) return;
    setBusy("stage");
    try {
      await ssApi.cmsStage("story", idOf(saved));
      toast.success("Sent to staging. Check it there, then publish.");
      one.reload();
    } catch (err) { toast.error(err); } finally { setBusy(""); }
  };
  const publish = async () => {
    await ssApi.cmsPublish("story", idOf(doc));
    toast.success(state === "scheduled" ? "Published. It appears on startupstory.ca at its publish time." : "Published. It's on startupstory.ca within a few minutes.");
    one.reload();
  };
  const unpublish = async () => {
    await ssApi.cmsUnpublish("story", idOf(doc));
    toast.success("Unpublished. It's off startupstory.ca and kept here as a draft.");
    one.reload();
  };
  const remove = async () => {
    await ssApi.cmsDelete("story", idOf(doc));
    toast.success("Story deleted.");
    navigate("/admin/ss/stories");
  };
  const uploadHero = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("hero");
    try {
      const { dataUrl, filename } = await prepareImage(file);
      const out = await ssApi.uploadImage(dataUrl, filename);
      if (!out?.assetId) throw new Error("The upload didn't return an image. Try again.");
      set({ heroImage: out.assetId, heroUrl: out.url || "" });
    } catch (err) { toast.error(err); } finally { setBusy(""); }
  };

  if (!isNew && !doc) {
    return (
      <ListState loading={one.loading} error={one.error} onRetry={one.reload} empty
        emptyTitle="This story isn't here" emptyBody="It may have been deleted, or it belongs to someone else."
        emptyAction={<Link to="/admin/ss/stories" className="font-semibold text-ttfc-pink hover:underline">Back to Stories</Link>} />
    );
  }
  const fr = lang === "fr";
  const staged = !!doc?.staged && !doc?.hasDraft && !dirty;
  const address = `${SS_SITE}/${fr ? "fr/" : ""}stories/${form.slug || "…"}`;

  return (
    <>
      <PageHeader
        title={form.title || (isNew ? "New story" : "Untitled story")}
        status={<>
          {doc && <ChangeBadge doc={doc} />}
          {state === "live" && <Badge tone="good">On startupstory.ca</Badge>}
          {state === "scheduled" && <Badge tone="purple">Scheduled</Badge>}
          {placementLabel && <Badge tone="orange">{placementLabel}</Badge>}
        </>}
        actions={<>
          <Link to="/admin/ss/stories" className="inline-flex items-center gap-1 text-sm font-semibold text-ttfc-muted hover:text-ttfc-text"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Stories</Link>
          {dirty && <span className="text-xs font-semibold text-[#92400E]">Not saved yet</span>}
          <Button icon={Save} loading={busy === "save"} disabled={readOnly || !!busy || !form.title.trim() || (!dirty && !isNew)} onClick={onSave} variant={canStage ? "secondary" : "primary"}>Save draft</Button>
          {canStage && <Button icon={Send} loading={busy === "stage"} disabled={!!busy || (!dirty && !doc?.hasDraft && !isNew)} onClick={stage} variant={staged ? "secondary" : "primary"} title={missing.length ? `Add ${missing.join(", ")}` : undefined}>Stage</Button>}
          {canUnpublish && <Button variant="secondary" disabled={!!busy} onClick={() => setConfirm("unpublish")}>Unpublish</Button>}
          {canPublish && doc && <Button icon={staged ? Upload : Lock} disabled={!!busy || !staged} variant={staged ? "primary" : "secondary"} onClick={() => setConfirm("publish")} title={staged ? undefined : "Stage the latest changes first"}>Publish</Button>}
        </>}
      />
      {readOnly && <Banner tone="warn" className="mb-4" title="Read only">This story belongs to {doc.owner || "someone else"}. Writers can edit their own stories only.</Banner>}
      {!canStage && <Banner className="mb-4" title="You save drafts; an editor publishes">When it's ready, tell an editor. They stage it, check it and publish it.</Banner>}
      {missing.length > 0 && canStage && (dirty || doc?.hasDraft || isNew) && <p className="mb-4 text-xs text-ttfc-muted">Before it can be staged: {missing.join(", ")}.</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Tabs label="Language" value={lang} onChange={setLang} className="mb-0" tabs={[{ key: "en", label: "English" }, { key: "fr", label: `Français${form.fr.status === "none" ? " (off)" : ""}` }]} />
          {fr && form.fr.status === "none" && (
            <Banner tone="warn" title="French is off for this story">The French site shows the English story with a notice. Write the French below and set French version to “Reviewed French” (or “Machine translation”) on the right to show it.</Banner>
          )}
          <Card className="flex flex-col gap-4">
            <Field label={fr ? "Titre (French title)" : "Headline"} required={!fr}>
              {(id) => <Input id={id} value={fr ? form.fr.title : form.title} maxLength={200} className="text-lg font-semibold"
                onChange={(e) => (fr ? setFr({ title: e.target.value }) : onTitle(e.target.value))} />}
            </Field>
            <Field label={fr ? "Chapeau (French dek)" : "Dek"} hint="One or two sentences under the headline.">
              {(id) => <Textarea id={id} rows={2} maxLength={400} value={fr ? form.fr.dek : form.dek} onChange={(e) => (fr ? setFr({ dek: e.target.value }) : set({ dek: e.target.value }))} />}
            </Field>
            {!fr && (
              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                <div>
                  <p className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Hero image</p>
                  {form.heroUrl ? <img src={`${form.heroUrl}?w=400`} alt="" className="aspect-[16/10] w-full rounded-lg object-cover" /> : <div className="flex aspect-[16/10] items-center justify-center rounded-lg border border-dashed border-[#E3E0EE] text-xs text-ttfc-muted">No image</div>}
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" icon={ImagePlus} loading={busy === "hero"} onClick={() => heroRef.current?.click()}>{form.heroImage ? "Replace" : "Upload"}</Button>
                    {form.heroImage && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => set({ heroImage: "", heroUrl: "", heroAlt: "" })} aria-label="Remove the hero image" />}
                  </div>
                  <input ref={heroRef} type="file" accept="image/*" className="hidden" onChange={uploadHero} />
                </div>
                <Field label="Hero image description" hint="What the picture shows, for people who can't see it. Required with an image.">
                  {(id) => <Textarea id={id} rows={3} maxLength={200} value={form.heroAlt} disabled={!form.heroImage} onChange={(e) => set({ heroAlt: e.target.value })} />}
                </Field>
              </div>
            )}
          </Card>
          <SSRichText key={`${editorKey}-${lang}`} label={fr ? "French body" : "Story body"} value={fr ? form.fr.body : form.body}
            onChange={(body) => (fr ? setFr({ body }) : set({ body }))} />
          <p className="-mt-2 text-xs text-ttfc-muted">{fr ? `${wordCount(ptToPlain(form.fr.body))} words in French` : `${words} words`} · {address}</p>
        </div>

        <aside className="flex flex-col gap-4 xl:sticky xl:top-20">
          <Card className="flex flex-col gap-3.5">
            <Field label="Section" required>
              {(id) => (
                <Select id={id} value={form.section} onChange={(e) => set({ section: e.target.value })}>
                  <option value="">{sections.loading ? "Loading…" : sections.error ? "Couldn't load sections" : "Choose a section"}</option>
                  {sections.docs.map((s) => <option key={idOf(s)} value={idOf(s)}>{s.title || idOf(s)}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Publish time" hint={form.publishedAt && Date.parse(form.publishedAt) > Date.now() ? "In the future: the story appears then, once published." : "Empty: the time it's published."}>
              {(id) => <Input id={id} type="datetime-local" value={toLocalInput(form.publishedAt)} onChange={(e) => set({ publishedAt: fromLocalInput(e.target.value) })} />}
            </Field>
            <Field label="Author" required>
              {(id) => (
                <Select id={id} value={form.author} onChange={(e) => set({ author: e.target.value })}>
                  <option value="">{authors.loading ? "Loading…" : authors.error ? "Couldn't load authors" : "Choose an author"}</option>
                  {authors.docs.map((a) => <option key={idOf(a)} value={idOf(a)}>{nameOf(a)}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Address" hint={address}>
              {(id) => <Input id={id} value={form.slug} maxLength={96} disabled={!!doc && !doc.unpublished && !canPublish} onChange={(e) => { setSlugTouched(true); set({ slug: slugify(e.target.value) }); }} />}
            </Field>
            <div>
              <p className="mb-1 text-[13px] font-semibold text-ttfc-text/90">Placement</p>
              {placementLabel ? <Badge tone="orange">{placementLabel}</Badge> : <p className="text-sm text-ttfc-muted">None.</p>}
              <p className="mt-1 text-[11px] leading-4 text-[#8A86A0]">Sponsored and partner labels are booked by editors in Placements and shown on the story automatically.</p>
            </div>
          </Card>

          <Card className="flex flex-col gap-3.5">
            <Field label="French version">
              {(id) => <Select id={id} value={form.fr.status} onChange={(e) => setFr({ status: e.target.value })}>{FR_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>}
            </Field>
            <Button size="sm" variant="ghost" onClick={() => setLang(fr ? "en" : "fr")}>{fr ? "Back to the English" : "Edit the French"}</Button>
          </Card>

          <Card className="flex flex-col gap-3.5">
            <p className="text-[13px] font-semibold text-ttfc-text/90">5x5 cell</p>
            <div className="grid grid-cols-2 gap-2">
              <TaxonomySelect kind="pillar" value={form.pillar} onChange={(pillar) => set({ pillar })} blank="Pillar" />
              <TaxonomySelect kind="sector" value={form.sector} onChange={(sector) => set({ sector })} blank="Sector" />
            </div>
            <Field label="City" hint="e.g. Toronto, Waterloo, Montréal.">{(id) => <Input id={id} value={form.city} maxLength={80} onChange={(e) => set({ city: e.target.value })} />}</Field>
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Linked startups</p>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {form.startupSlugs.map((slug) => (
                  <StartupPicker key={slug} valueKey="slug" value={slug} label={slug} onChange={() => set({ startupSlugs: form.startupSlugs.filter((s) => s !== slug) })} />
                ))}
              </div>
              <StartupPicker valueKey="slug" value="" placeholder="Add a startup" onChange={(slug) => slug && !form.startupSlugs.includes(slug) && set({ startupSlugs: [...form.startupSlugs, slug] })} />
            </div>
          </Card>

          <Card className="flex flex-col gap-3.5">
            <p className="text-[13px] font-semibold text-ttfc-text/90">SEO and social</p>
            <Field label="SEO title" hint={`${form.seoTitle.length}/70. Empty: the headline.`}>{(id) => <Input id={id} value={form.seoTitle} maxLength={120} onChange={(e) => set({ seoTitle: e.target.value })} />}</Field>
            <Field label="SEO description" hint={`${form.seoDescription.length}/160. Empty: the dek.`}>{(id) => <Textarea id={id} rows={3} maxLength={300} value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} />}</Field>
            <Field label="Social post" hint={`${form.socialText.length}/280. The text shared with the link.`}>{(id) => <Textarea id={id} rows={3} maxLength={500} value={form.socialText} onChange={(e) => set({ socialText: e.target.value })} />}</Field>
            <Switch checked={form.inDailyStory} onChange={(inDailyStory) => set({ inDailyStory })} label="In The Daily Story" description="Include it in the next Daily Story newsletter." />
          </Card>

          {doc && (
            <div className="flex flex-wrap items-center gap-3 px-1 text-xs">
              {state === "live" && form.slug && <a href={`${SS_SITE}/stories/${form.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ttfc-pink hover:underline">Open on startupstory.ca <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>}
              {doc.interviewId && <Link to={`/admin/ss/interviews?open=${encodeURIComponent(doc.interviewId)}`} className="font-semibold text-ttfc-pink hover:underline">Its interview</Link>}
              {ss.can("delete") && <Button size="sm" variant="ghost" icon={Trash2} className="ml-auto" onClick={() => setConfirm("delete")}>Delete story</Button>}
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog open={confirm === "publish"} onClose={() => setConfirm(null)} onConfirm={publish} tone="default" confirmLabel="Publish to startupstory.ca"
        title={`Publish “${form.title}”?`}
        body={state === "scheduled" ? "The staged version goes live at its publish time." : "The staged version goes on startupstory.ca for every visitor."} />
      <ConfirmDialog open={confirm === "unpublish"} onClose={() => setConfirm(null)} onConfirm={unpublish} confirmLabel="Unpublish"
        title={`Unpublish “${form.title}”?`} body="It comes off startupstory.ca. Nothing is lost: the story stays here as a draft you can stage and publish again." />
      <ConfirmDialog open={confirm === "delete"} onClose={() => setConfirm(null)} onConfirm={remove} confirmLabel="Delete story"
        title={`Delete “${form.title || "this story"}”?`} body="It comes off startupstory.ca, staging and this panel. This can't be undone." />
    </>
  );
}

export default function SSStoryEditor() {
  return <SSPage><Editor /></SSPage>;
}
