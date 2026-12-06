import { Trash2 } from "lucide-react";
import { Button, Field, Input, Switch, Textarea } from "../ui";
import { ImagePicker } from "./CmsParts";
import { EXHIBIT_DEFAULTS, fillCity } from "../../lib/exhibitSection";

/* The Exhibit section on the event page (Dec 6 2026, the owner: "I need this to be turned on and off. I also need
   this to be fully editable"). Every word, both links and the floor plan box. Empty = the design's own. */
export default function ExhibitSectionEditor({ form, setForm, cityName, disabled }) {
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const flag = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const city = cityName || "the city";
  const ph = (k) => fillCity(EXHIBIT_DEFAULTS[k], city);
  const linkHint = "A page of this site (starting with /), an https link, mailto: or tel:. Empty = where it goes now.";
  return (
    <div className="grid gap-5">
      <Switch label="Show the Exhibit section on the event page" checked={form.exhibitShow} onChange={flag("exhibitShow")} disabled={disabled} />
      <fieldset disabled={disabled || !form.exhibitShow} className={`grid gap-4 ${form.exhibitShow ? "" : "opacity-50"}`}>
        <Field label="Heading" hint="{city} becomes the event's city. Empty = the words shown in grey.">
          <Input value={form.exhibitHeading} onChange={set("exhibitHeading")} placeholder={ph("heading")} maxLength={160} />
        </Field>
        <Field label="Text under the heading" hint="Shown on computers. Phones show the heading, the floor plan box and the links.">
          <Textarea rows={3} value={form.exhibitText} onChange={set("exhibitText")} placeholder={ph("text")} maxLength={800} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First link's words"><Input value={form.exhibitLink1Label} onChange={set("exhibitLink1Label")} placeholder={ph("link1Label")} maxLength={60} /></Field>
          <Field label="First link goes to" hint={linkHint}><Input value={form.exhibitLink1Url} onChange={set("exhibitLink1Url")} placeholder="The event's Exhibit page" /></Field>
        </div>
        <Switch label="Show the second link" checked={form.exhibitLink2Show} onChange={flag("exhibitLink2Show")} />
        {form.exhibitLink2Show && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Second link's words"><Input value={form.exhibitLink2Label} onChange={set("exhibitLink2Label")} placeholder={ph("link2Label")} maxLength={60} /></Field>
            <Field label="Second link goes to" hint={linkHint}><Input value={form.exhibitLink2Url} onChange={set("exhibitLink2Url")} placeholder="The event's Exhibitors page" /></Field>
          </div>
        )}
        <div className="grid gap-2">
          <ImagePicker
            label="Floor plan picture (optional)"
            aspect="aspect-[16/9]"
            url={form.exhibitFloorImageUrl}
            disabled={disabled}
            onUploaded={({ assetId, url, preview }) => setForm((f) => ({ ...f, exhibitFloorImage: assetId, exhibitFloorImageUrl: url || preview }))}
          />
          {form.exhibitFloorImageUrl && (
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setForm((f) => ({ ...f, exhibitFloorImage: "", exhibitFloorImageUrl: "" }))}>Remove picture</Button>
          )}
        </div>
        <Field label="Note in the floor plan box" hint="Shown when there's no picture.">
          <Input value={form.exhibitFloorNote} onChange={set("exhibitFloorNote")} placeholder={ph("floorNote")} maxLength={200} />
        </Field>
        <Switch label="Show the floor plan link" checked={form.exhibitFloorLinkShow} onChange={flag("exhibitFloorLinkShow")} />
        {form.exhibitFloorLinkShow && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Floor plan link's words"><Input value={form.exhibitFloorLinkLabel} onChange={set("exhibitFloorLinkLabel")} placeholder={ph("floorLinkLabel")} maxLength={60} /></Field>
            <Field label="Floor plan link goes to" hint="A link to the real floor plan (a PDF or a page). The link only shows once it has an address."><Input value={form.exhibitFloorLinkUrl} onChange={set("exhibitFloorLinkUrl")} placeholder="https://… or /…" /></Field>
          </div>
        )}
      </fieldset>
    </div>
  );
}
