import { useRef, useState } from "react";
import { ImagePlus, Plus, UserRound } from "lucide-react";
import { useToast } from "../toastContext";
import { Button, Card, Drawer, Field, Input, PageHeader, TableWrap, Tabs, Textarea } from "../ui";
import { prepareImage } from "../cms/imageUpload";
import { ChangeBadge } from "../cms/workflow";
import { CmsFlowButtons, ListState, SSPage, StoryListPicker } from "./SSParts";
import { useSS } from "./ssContext";
import { useCmsDocs, useTaxonomy } from "./ssHooks";
import { ssApi } from "./ssApi";
import { idOf } from "./ssPaths";
import { SS_SITE, cellIdOf, linesToLinks, linksToLines, slugify } from "./ssFormat";
import { imageUrlFromRef } from "./portableText";

/* =========================================================
   StartupStory › Site text (editors and admins). What frames the
   stories on startupstory.ca, all in Sanity through the content proxy,
   saved → staged → published like a story:
     Home page      ssHome: the lead story, the rail, featured 5x5
                    cells, "Heard around the world", Founder First
     Site settings  ssSettings: the site's name and description (EN/FR),
                    menu, footer links, social accounts, the TTFC event
     Sections       Feature, The Funding Desk, Founder First…
     Authors        the bylines: name, role, photo, bio (EN/FR)
========================================================= */

const s = (v) => (v === null || v === undefined ? "" : String(v));
const refId = (v) => s(v && typeof v === "object" ? v._ref : v);
const refIds = (a) => (Array.isArray(a) ? a.map(refId).filter(Boolean) : []);
const orNull = (v) => (String(v ?? "").trim() ? String(v).trim() : null);

/* One singleton (id = its type): load, edit, save → stage → publish. */
function Singleton({ type, label, formOf, bodyOf, children }) {
  const ss = useSS();
  const toast = useToast();
  const docs = useCmsDocs(type);
  const doc = docs.docs.find((d) => idOf(d) === type) || docs.docs[0] || null;
  const [state, setState] = useState(null);   // { for, base, form }
  const key = docs.data === undefined ? null : idOf(doc) || "new";
  if (key && state?.for !== key) setState({ for: key, base: formOf(doc), form: formOf(doc) });
  if (docs.loading || !state) return <ListState loading={docs.loading} error={docs.error} onRetry={docs.reload}><span /></ListState>;
  if (docs.error && !docs.data) return <ListState error={docs.error} onRetry={docs.reload} />;
  const canEdit = ss.can("site.edit");
  const dirty = JSON.stringify(state.form) !== JSON.stringify(state.base);
  const set = (patch) => setState((st) => ({ ...st, form: { ...st.form, ...patch } }));
  const save = async () => {
    try {
      const out = doc ? await ssApi.cmsUpdate(type, idOf(doc), bodyOf(state.form)) : await ssApi.cmsCreate(type, bodyOf(state.form));
      setState((st) => ({ ...st, for: idOf(out) || st.for, base: st.form }));
      docs.reload();
      return out;
    } catch (err) { toast.error(err); return null; }
  };
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-sm font-semibold text-[#151035]">{label}</span>
        <CmsFlowButtons type={type} doc={doc} dirty={dirty} canEdit={canEdit} onSave={save} onChanged={docs.reload} what={label.toLowerCase()} />
      </div>
      {children(state.form, set, !canEdit)}
    </Card>
  );
}

function HomeTab() {
  const stories = useCmsDocs("story");
  const tax = useTaxonomy();
  const list = stories.docs.filter((d) => !d.unpublished);
  return (
    <Singleton type="ssHome" label="The home page"
      formOf={(d) => ({ leadStory: refId(d?.leadStory), rail: refIds(d?.rail), featuredCells: Array.isArray(d?.featuredCells) ? d.featuredCells : [], heardAroundWorld: refIds(d?.heardAroundWorld), founderFirst: refIds(d?.founderFirst) })}
      bodyOf={(f) => ({ leadStory: f.leadStory || null, rail: f.rail, featuredCells: f.featuredCells, heardAroundWorld: f.heardAroundWorld, founderFirst: f.founderFirst })}>
      {(f, set, ro) => (
        <>
          {stories.error && <p className="text-sm text-[#B91C1C]">Stories couldn't be loaded: {stories.error.message}</p>}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <Field label="Lead story" hint="The big story at the top. Empty: the newest story.">
                {() => <StoryListPicker value={f.leadStory ? [f.leadStory] : []} stories={list} max={1} disabled={ro} label="Choose the lead story" onChange={(v) => set({ leadStory: v[0] || "" })} />}
              </Field>
              <Field label="The rail" hint="The stories beside the lead, in order. Empty: the next newest.">
                {() => <StoryListPicker value={f.rail} stories={list} max={6} disabled={ro} onChange={(rail) => set({ rail })} />}
              </Field>
            </div>
            <div className="flex flex-col gap-4">
              <Field label="Canadian startups, heard around the world" hint="The dark band.">
                {() => <StoryListPicker value={f.heardAroundWorld} stories={list} max={6} disabled={ro} onChange={(heardAroundWorld) => set({ heardAroundWorld })} />}
              </Field>
              <Field label="Founder First" hint="The founder cards.">
                {() => <StoryListPicker value={f.founderFirst} stories={list} max={8} disabled={ro} onChange={(founderFirst) => set({ founderFirst })} />}
              </Field>
            </div>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Featured 5x5 cells <span className="font-normal text-ttfc-muted">(highlighted in “Explore the 5x5”)</span></legend>
            <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
              {tax.pillars.flatMap((p) => tax.sectors.map((x) => {
                const id = cellIdOf(p.key, x.key);
                const on = f.featuredCells.includes(id);
                return (
                  <label key={id} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={on} disabled={ro} onChange={() => set({ featuredCells: on ? f.featuredCells.filter((c) => c !== id) : [...f.featuredCells, id] })} />
                    {p.label} × {x.label}
                  </label>
                );
              }))}
            </div>
          </fieldset>
        </>
      )}
    </Singleton>
  );
}

const SOCIALS = [["linkedin", "LinkedIn"], ["x", "X (Twitter)"], ["instagram", "Instagram"], ["youtube", "YouTube"]];
function SettingsTab() {
  return (
    <Singleton type="ssSettings" label="Site settings"
      formOf={(d) => ({
        title: s(d?.title), description: s(d?.description), descriptionFr: s(d?.descriptionFr), nav: linksToLines(d?.nav), footerLinks: linksToLines(d?.footerLinks),
        social: Object.fromEntries(SOCIALS.map(([k]) => [k, s(d?.social?.[k])])),
        ttfcEvent: { name: s(d?.ttfcEvent?.name), dates: s(d?.ttfcEvent?.dates), city: s(d?.ttfcEvent?.city), url: s(d?.ttfcEvent?.url) },
      })}
      bodyOf={(f) => ({
        title: orNull(f.title), description: orNull(f.description), descriptionFr: orNull(f.descriptionFr), nav: linesToLinks(f.nav), footerLinks: linesToLinks(f.footerLinks),
        social: Object.fromEntries(Object.entries(f.social).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)),
        ttfcEvent: Object.fromEntries(Object.entries(f.ttfcEvent).map(([k, v]) => [k, v.trim()])),
      })}>
      {(f, set, ro) => (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Site name">{(id) => <Input id={id} value={f.title} disabled={ro} placeholder="StartupStory" onChange={(e) => set({ title: e.target.value })} />}</Field>
            <span />
            <Field label="Description" hint="For search engines and link previews.">{(id) => <Textarea id={id} rows={3} value={f.description} disabled={ro} onChange={(e) => set({ description: e.target.value })} />}</Field>
            <Field label="Description in French">{(id) => <Textarea id={id} rows={3} value={f.descriptionFr} disabled={ro} onChange={(e) => set({ descriptionFr: e.target.value })} />}</Field>
            <Field label="Menu" hint="One link per line: Words | /startups or https://… (add | French words for the French site)">{(id) => <Textarea id={id} rows={6} value={f.nav} disabled={ro} onChange={(e) => set({ nav: e.target.value })} />}</Field>
            <Field label="Footer links" hint="One link per line: Words | /about | French words (optional)">{(id) => <Textarea id={id} rows={6} value={f.footerLinks} disabled={ro} onChange={(e) => set({ footerLinks: e.target.value })} />}</Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SOCIALS.map(([k, l]) => <Field key={k} label={l}>{(id) => <Input id={id} value={f.social[k]} disabled={ro} placeholder="https://…" onChange={(e) => set({ social: { ...f.social, [k]: e.target.value } })} />}</Field>)}
          </div>
          <div>
            <p className="mb-2 text-[13px] font-semibold text-ttfc-text/90">The TTFC event card</p>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[["name", "Event name"], ["dates", "Dates"], ["city", "City"], ["url", "Link"]].map(([k, l]) => (
                <Field key={k} label={l}>{(id) => <Input id={id} value={f.ttfcEvent[k]} disabled={ro} onChange={(e) => set({ ttfcEvent: { ...f.ttfcEvent, [k]: e.target.value } })} />}</Field>
              ))}
            </div>
          </div>
        </>
      )}
    </Singleton>
  );
}

/* Sections and authors: lists of documents, each edited in a side panel. */
const SECTION = {
  type: "section", singular: "section", empty: "No sections yet. The server adds the standard ones (Feature, The Funding Desk, Founder First…) on its first start.",
  formOf: (d) => ({ title: s(d?.title), titleFr: s(d?.titleFr), slug: s(d?.slug?.current || d?.slug), description: s(d?.description), descriptionFr: s(d?.descriptionFr) }),
  bodyOf: (f) => ({ title: f.title.trim(), titleFr: orNull(f.titleFr), slug: f.slug || slugify(f.title), description: orNull(f.description), descriptionFr: orNull(f.descriptionFr) }),
  title: (f) => f.title,
};
const AUTHOR = {
  type: "author", singular: "author", empty: "No authors yet. Add the people whose names go on stories.",
  formOf: (d) => ({ name: s(d?.name), slug: s(d?.slug?.current || d?.slug), role: s(d?.role), photo: s(d?.photo?.asset?._ref || d?.photo?.asset), photoUrl: s(d?.photoUrl), bio: s(d?.bio), bioFr: s(d?.bioFr), linkedin: s(d?.linkedin) }),
  bodyOf: (f) => ({ name: f.name.trim(), slug: f.slug || slugify(f.name), role: orNull(f.role), photo: f.photo || null, bio: orNull(f.bio), bioFr: orNull(f.bioFr), linkedin: orNull(f.linkedin) }),
  title: (f) => f.name,
};

function DocPanel({ kind, doc, canEdit, onClose, onChanged }) {
  const toast = useToast();
  const [form, setForm] = useState(() => kind.formOf(doc));
  const [base, setBase] = useState(() => kind.formOf(doc));
  const [current, setCurrent] = useState(doc);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const save = async () => {
    if (!kind.title(form).trim()) { toast.error(`Give the ${kind.singular} a name first.`); return null; }
    try {
      const out = current ? await ssApi.cmsUpdate(kind.type, idOf(current), kind.bodyOf(form)) : await ssApi.cmsCreate(kind.type, kind.bodyOf(form));
      setBase(form); setCurrent(out); onChanged();
      return out;
    } catch (err) { toast.error(err); return null; }
  };
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try { const { dataUrl, filename } = await prepareImage(file); const out = await ssApi.uploadImage(dataUrl, filename); set({ photo: out.assetId, photoUrl: out.url || "" }); }
    catch (err) { toast.error(err); } finally { setUploading(false); }
  };
  const ro = !canEdit;
  const field = (label, key, hint) => <Field label={label} hint={hint}>{(id) => <Input id={id} value={form[key]} disabled={ro} onChange={(e) => set({ [key]: e.target.value })} />}</Field>;
  const area = (label, key) => <Field label={label}>{(id) => <Textarea id={id} rows={3} value={form[key]} disabled={ro} onChange={(e) => set({ [key]: e.target.value })} />}</Field>;
  return (
    <Drawer open onClose={onClose} title={kind.title(form) || `New ${kind.singular}`}
      footer={<CmsFlowButtons type={kind.type} doc={current} dirty={dirty} canEdit={canEdit} onSave={save} onChanged={onChanged} what={`this ${kind.singular}`} busy={uploading} />}>
      <div className="flex flex-col gap-4">
        {kind.type === "section" ? <>
          {field("Name", "title")}
          {field("Name in French", "titleFr")}
          {field("Address", "slug", `${SS_SITE}/sections/${form.slug || slugify(form.title) || "…"}`)}
          {area("Description", "description")}
          {area("Description in French", "descriptionFr")}
        </> : <>
          {field("Name", "name")}
          {field("Role", "role", "e.g. Senior writer")}
          {field("Address", "slug", `${SS_SITE}/authors/${form.slug || slugify(form.name) || "…"}`)}
          <div className="flex items-center gap-3">
            {form.photoUrl || form.photo ? <img src={`${form.photoUrl || imageUrlFromRef(form.photo)}?w=160`} alt="" className="h-16 w-16 rounded-full object-cover" /> : <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#F1F0F5] text-[#8A86A0]"><UserRound className="h-7 w-7" aria-hidden="true" /></span>}
            {!ro && <Button size="sm" icon={ImagePlus} loading={uploading} onClick={() => fileRef.current?.click()}>{form.photo ? "Replace photo" : "Upload photo"}</Button>}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
          </div>
          {area("Bio", "bio")}
          {area("Bio in French", "bioFr")}
          {field("LinkedIn", "linkedin")}
        </>}
      </div>
    </Drawer>
  );
}

function DocList({ kind }) {
  const ss = useSS();
  const docs = useCmsDocs(kind.type);
  const [open, setOpen] = useState(null);
  const canEdit = ss.can("site.edit");
  return (
    <Card>
      <div className="mb-3 flex items-center">
        <span className="text-sm font-semibold capitalize text-[#151035]">{kind.type}s</span>
        {canEdit && <Button size="sm" icon={Plus} className="ml-auto" onClick={() => setOpen("new")}>Add {kind.singular === "author" ? "an" : "a"} {kind.singular}</Button>}
      </div>
      <ListState loading={docs.loading && !docs.data} error={!docs.data && docs.error} onRetry={docs.reload} empty={!docs.docs.length} emptyTitle={`No ${kind.type}s`} emptyBody={kind.empty}>
        <TableWrap>
          <thead><tr><th>Name</th><th>{kind.type === "section" ? "French" : "Role"}</th><th>Where it is</th></tr></thead>
          <tbody>
            {docs.docs.map((d) => (
              <tr key={idOf(d)} className="cursor-pointer hover:bg-[#F6F5FA]" onClick={() => setOpen(d)}>
                <td className="font-semibold">{d.title || d.name || idOf(d)}</td>
                <td className="text-ttfc-muted">{kind.type === "section" ? d.titleFr || "—" : d.role || "—"}</td>
                <td><ChangeBadge doc={d} /></td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </ListState>
      {open && <DocPanel key={open === "new" ? "new" : idOf(open)} kind={kind} doc={open === "new" ? null : open} canEdit={canEdit} onClose={() => setOpen(null)} onChanged={docs.reload} />}
    </Card>
  );
}

function SiteText() {
  const [tab, setTab] = useState("home");
  return (
    <>
      <PageHeader title="Site text" description="What frames the stories on startupstory.ca: the home page's picks, the site's name, menu and footer, the sections and the authors. Saved, staged and published like a story." />
      <Tabs label="Site text" value={tab} onChange={setTab} tabs={[{ key: "home", label: "Home page" }, { key: "settings", label: "Site settings" }, { key: "sections", label: "Sections" }, { key: "authors", label: "Authors" }]} />
      {tab === "home" && <HomeTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "sections" && <DocList kind={SECTION} />}
      {tab === "authors" && <DocList kind={AUTHOR} />}
    </>
  );
}

export default function SSSiteText() {
  return <SSPage min="editor"><SiteText /></SSPage>;
}
