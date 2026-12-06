import { useRef, useState } from "react";
import { FileUp, Trash2 } from "lucide-react";
import { Button, Field, Input } from "../ui";
import { useToast } from "../toastContext";
import { ImagePicker } from "./CmsParts";
import { uploadRaw } from "./uploadFile";

/* Admin › Event pages › Brochure (Dec 6 2026, approved boards 21–22): this event's own brochure. Once a PDF is here
   (and published), the event page shows the Brochure section: visitors leave their details, get it by email and can
   download it straight away. Downloads are listed in Sales › Brochure downloads. Uploading is management only
   (the server's large-file upload). */
export default function EventBrochureEditor({ form, setForm, eventName, disabled, canUpload }) {
  const toast = useToast();
  const input = useRef(null);
  const [pct, setPct] = useState(-1);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onFile = async (file) => {
    if (!file) return;
    if (file.type !== "application/pdf") { toast.error("Pick a PDF file."); return; }
    if (file.size > 40 * 1024 * 1024) { toast.error("The PDF must be 40 MB or smaller."); return; }
    setPct(0);
    try {
      const out = await uploadRaw(file, (p) => setPct(Math.round(p * 100)));
      setForm((f) => ({ ...f, brochurePdf: out.url }));
      toast.success("Brochure uploaded. It saves with the event.");
    } catch (err) { toast.error(err); } finally {
      setPct(-1);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept="application/pdf" className="sr-only" aria-label="Upload the brochure PDF" disabled={disabled || !canUpload || pct >= 0} onChange={(e) => onFile(e.target.files?.[0])} />
        <Button icon={FileUp} onClick={() => input.current?.click()} disabled={disabled || !canUpload || pct >= 0}>{form.brochurePdf ? "Replace the PDF" : "Upload the PDF"}</Button>
        {pct >= 0 && <span className="text-sm text-ttfc-muted">Uploading… {pct}%</span>}
        {form.brochurePdf && pct < 0 && (
          <>
            <a href={form.brochurePdf} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#D6308C] hover:underline">Open the PDF</a>
            <Button size="sm" variant="ghost" icon={Trash2} disabled={disabled} onClick={() => setForm((f) => ({ ...f, brochurePdf: "" }))}>Remove</Button>
          </>
        )}
        {!canUpload && <span className="text-sm text-ttfc-muted">Uploading a PDF is for management.</span>}
      </div>
      <p className="text-sm text-ttfc-muted">
        {form.brochurePdf
          ? "The event page shows the Brochure section once this is published. Visitors leave their name, email, company and job title, get it by email and can download it right away."
          : "No brochure yet: the event page has no Brochure section."}
      </p>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="Brochure name" hint="Used on the page and in the email.">
          <Input value={form.brochureTitle} onChange={set("brochureTitle")} maxLength={120} placeholder={`${eventName || "Event"} brochure`} disabled={disabled} />
        </Field>
        <Field label="Pages (optional)">
          <Input type="number" min={1} max={200} value={form.brochurePages} onChange={set("brochurePages")} disabled={disabled} />
        </Field>
      </div>
      <div className="grid max-w-[220px] gap-2">
        <ImagePicker label="Cover picture (optional)" aspect="aspect-[210/297]" url={form.brochureCoverUrl} disabled={disabled}
          onUploaded={({ assetId, url, preview }) => setForm((f) => ({ ...f, brochureCover: assetId, brochureCoverUrl: url || preview }))} />
        {form.brochureCoverUrl && <Button size="sm" variant="ghost" icon={Trash2} disabled={disabled} onClick={() => setForm((f) => ({ ...f, brochureCover: "", brochureCoverUrl: "" }))}>Remove cover</Button>}
      </div>
    </div>
  );
}
