import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from "lucide-react";
import { Button, Field, Input, Select } from "../ui";
import { useToast } from "../toastContext";
import { uploadImage } from "./imageUpload";
import { GALLERY_TAGS } from "../../lib/eventGallery";

/* Admin › Event pages › Gallery (Dec 6 2026, approved boards 19–20): the event's gallery page. Upload many photos at
   once, tag each (Day 1, Day 2, Expo, Awards night… the page's filters), describe it, order them, pick the cover,
   credit the photographer, and choose when the page shows. Saved with the rest of the event (autosave, staging). */
const MAX = 400;
const SHOW = [
  { value: "auto", label: "Automatic: once the event has started and has photos" },
  { value: "on", label: "Always (when it has photos)" },
  { value: "off", label: "Hidden" },
];

export default function EventGalleryEditor({ form, setForm, disabled }) {
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState("");
  const photos = form.galleryPhotos || [];
  const setPhotos = (fn) => setForm((f) => ({ ...f, galleryPhotos: fn(f.galleryPhotos || []) }));

  const onFiles = async (files) => {
    const list = [...(files || [])].filter((f) => /^image\//.test(f.type)).slice(0, Math.max(0, MAX - photos.length));
    if (!list.length) return;
    let done = 0;
    for (const file of list) {
      setBusy(`Uploading ${done + 1} of ${list.length}…`);
      try {
        const out = await uploadImage(file, { kind: "photo" });
        setPhotos((p) => (p.some((x) => x.asset === out.assetId) ? p : [...p, { asset: out.assetId, url: out.url || out.preview, tag: "", alt: "" }]));
        done += 1;
      } catch (err) { toast.error(err); }
    }
    setBusy("");
    if (input.current) input.current.value = "";
    if (done) toast.success(`${done} photo${done === 1 ? "" : "s"} added. They save with the event.`);
  };
  const edit = (i, patch) => setPhotos((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i, d) => setPhotos((p) => { const n = [...p]; const j = i + d; if (j < 0 || j >= n.length) return p; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const remove = (i) => setPhotos((p) => p.filter((_, k) => k !== i));
  const setCover = (x) => setForm((f) => ({ ...f, galleryCover: x.asset, galleryCoverUrl: x.url }));

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="When the gallery page shows">
          <Select value={form.galleryShow || "auto"} onChange={(e) => setForm((f) => ({ ...f, galleryShow: e.target.value }))} disabled={disabled}>
            {SHOW.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label="Photographer credit" hint={'Shown as "Photos by …" at the top and on each photo.'}>
          <Input value={form.galleryCredit} onChange={(e) => setForm((f) => ({ ...f, galleryCredit: e.target.value }))} maxLength={120} placeholder="e.g. Jane Doe Photography" disabled={disabled} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept="image/*" multiple className="sr-only" aria-label="Add photos" disabled={disabled || !!busy} onChange={(e) => onFiles(e.target.files)} />
        <Button icon={ImagePlus} onClick={() => input.current?.click()} disabled={disabled || !!busy || photos.length >= MAX}>Add photos</Button>
        <span className="text-sm text-ttfc-muted">{busy || `${photos.length} of ${MAX} photos. Pick several at once. Tag each so visitors can filter.`}</span>
      </div>
      {photos.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {photos.map((x, i) => {
            const cover = form.galleryCover ? form.galleryCover === x.asset : i === 0;
            return (
              <li key={x.asset} className="grid gap-2 rounded-xl border border-ttfc-line p-3">
                <div className="relative aspect-[3/2] overflow-hidden rounded-lg bg-[#F6F5FA]">
                  {x.url ? <img src={x.url} alt={x.alt || ""} className="h-full w-full object-cover" loading="lazy" /> : null}
                  {cover && <span className="absolute left-2 top-2 rounded-full bg-[#151035] px-2 py-0.5 text-[11px] font-semibold text-white">Cover</span>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Select aria-label="Tag" value={x.tag || ""} onChange={(e) => edit(i, { tag: e.target.value })} disabled={disabled}>
                    <option value="">No tag</option>
                    {GALLERY_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </Select>
                  <Input aria-label="Description" value={x.alt || ""} onChange={(e) => edit(i, { alt: e.target.value })} placeholder="What's in it" maxLength={200} disabled={disabled} />
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" icon={ArrowUp} onClick={() => move(i, -1)} disabled={disabled || i === 0} aria-label="Move earlier" />
                  <Button size="sm" variant="ghost" icon={ArrowDown} onClick={() => move(i, 1)} disabled={disabled || i === photos.length - 1} aria-label="Move later" />
                  <Button size="sm" variant="ghost" icon={Star} onClick={() => setCover(x)} disabled={disabled || cover}>Make cover</Button>
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => remove(i)} disabled={disabled} aria-label="Remove photo" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
