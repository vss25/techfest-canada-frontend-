import { NodeViewWrapper } from "@tiptap/react";
import { Building2, GripVertical, Megaphone, Quote, Table2, Trash2, TriangleAlert, Image as ImageIcon } from "lucide-react";
import { Input, Textarea } from "../ui";
import { StartupPicker } from "./SSParts";

/* The cards the Story editor shows for its custom blocks (ssBlocks.js). Each says what it becomes on startupstory.ca. */

function Shell({ icon, title, note, editor, deleteNode, selected, children }) {
  const Icon = icon;
  const editable = editor?.isEditable;
  return (
    <NodeViewWrapper className={`my-3 rounded-[10px] border bg-[#F6F5FA] p-3 ${selected ? "border-[#D6308C]" : "border-[#E3E0EE]"}`} contentEditable={false}>
      <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6B6688]">
        {editable && <span data-drag-handle className="cursor-grab text-[#8A86A0]" title="Drag to move"><GripVertical className="h-4 w-4" aria-hidden="true" /></span>}
        <Icon className="h-4 w-4" aria-hidden="true" /> {title}
        {note && <span className="font-normal normal-case tracking-normal text-[#8A86A0]">{note}</span>}
        {editable && (
          <button type="button" onClick={deleteNode} aria-label={`Remove this ${title.toLowerCase()}`} className="ml-auto rounded-md p-1 text-[#8A86A0] hover:bg-white hover:text-[#B91C1C]">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {children}
    </NodeViewWrapper>
  );
}

export function StartupCardView(props) {
  const { node, updateAttributes, editor } = props;
  const slug = node.attrs.startupSlug || "";
  return (
    <Shell {...props} icon={Building2} title="Startup card" note="The startup's card from the directory, with its logo and stage.">
      <StartupPicker valueKey="slug" value={slug} label={slug} disabled={!editor.isEditable} onChange={(v) => updateAttributes({ startupSlug: v || "" })} />
    </Shell>
  );
}

export function FundingTableView(props) {
  const { node, updateAttributes, editor } = props;
  const ids = Array.isArray(node.attrs.roundIds) ? node.attrs.roundIds : [];
  return (
    <Shell {...props} icon={Table2} title="Funding table" note="Rounds from Funding rounds, as a table.">
      <Input aria-label="Funding round ids" value={ids.join(", ")} disabled={!editor.isEditable} placeholder="Round ids, separated by commas (copy them from Funding rounds)"
        onChange={(e) => updateAttributes({ roundIds: e.target.value.split(",").map((x) => x.trim()) })} />
    </Shell>
  );
}

export function FeatureCtaView(props) {
  return (
    <Shell {...props} icon={Megaphone} title="Get featured box">
      <p className="text-sm text-[#4A4566]">The “Get your startup featured” call to action, in the site's own words. Nothing to fill in.</p>
    </Shell>
  );
}

export function PullQuoteView(props) {
  const { node, updateAttributes, editor } = props;
  return (
    <Shell {...props} icon={Quote} title="Pull quote" note="Shown large. Use the founder's exact words.">
      <Textarea aria-label="Quote" rows={2} value={node.attrs.text || ""} disabled={!editor.isEditable} placeholder="The quote, word for word" onChange={(e) => updateAttributes({ text: e.target.value })} />
      <Input aria-label="Who said it" className="mt-2" value={node.attrs.attribution || ""} disabled={!editor.isEditable} placeholder="Who said it, e.g. Jane Doe, CEO of Acme" onChange={(e) => updateAttributes({ attribution: e.target.value })} />
    </Shell>
  );
}

export function ImageView(props) {
  const { node, updateAttributes, editor } = props;
  return (
    <Shell {...props} icon={ImageIcon} title="Image">
      {node.attrs.url ? <img src={`${node.attrs.url}${node.attrs.url.includes("?") ? "&" : "?"}w=900`} alt="" className="mb-2 max-h-72 rounded-lg object-contain" /> : <p className="mb-2 text-sm text-[#B91C1C]">No image uploaded.</p>}
      <Input aria-label="Image description" value={node.attrs.alt || ""} disabled={!editor.isEditable} placeholder="What the image shows, for people who can't see it" onChange={(e) => updateAttributes({ alt: e.target.value })} />
    </Shell>
  );
}

export function UnknownView(props) {
  const type = props.node.attrs.value?._type || "block";
  return (
    <Shell {...props} icon={TriangleAlert} title="Kept as it is" note={`A “${type}” block this editor can't show. It is saved unchanged.`}>
      <pre className="max-h-32 overflow-auto rounded-md bg-white p-2 text-[11px] text-[#4A4566]">{JSON.stringify(props.node.attrs.value, null, 1)}</pre>
    </Shell>
  );
}
