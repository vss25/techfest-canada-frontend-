import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Building2, Heading2, Heading3, ImagePlus, Italic, Link2, Megaphone, Pilcrow, Quote, Redo2, Table2, TextQuote, Undo2 } from "lucide-react";
import { prepareImage } from "../cms/imageUpload";
import { useToast } from "../toastContext";
import { focusRing } from "../ui";
import { SS_BLOCKS } from "./ssBlocks";
import { ptToTiptap, sanitizeHref, tiptapToPt } from "./portableText";
import { ssApi } from "./ssApi";

/* =========================================================
   The Story editor's body (TipTap). What it allows is exactly what
   the contract's Portable Text allows: paragraphs, H2, H3, quotes,
   bold, italic, links (http, https, mailto), and the custom blocks
   (startup card, funding table, get featured box, pull quote,
   image). `value` and `onChange` are Portable Text; the editor
   starts from `value` once (give it a new `key` to load another).
========================================================= */

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    bulletList: false, orderedList: false, listItem: false, listKeymap: false,
    code: false, codeBlock: false, strike: false, underline: false, horizontalRule: false,
    link: { openOnClick: false, autolink: true, protocols: ["https", "http", "mailto"], defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer nofollow", target: null } },
  }),
  Placeholder.configure({ placeholder: "Write the story. Use H2 for sections; add startup cards, pull quotes and images from the bar above." }),
  ...SS_BLOCKS,
];

function Tool({ icon, label, onClick, active, disabled }) {
  const Icon = icon;
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active === undefined ? undefined : !!active} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md px-1.5 text-[12px] font-semibold disabled:opacity-40 ${active ? "bg-[#151035] text-white" : "text-[#4A4566] hover:bg-[#F1F0F5]"} ${focusRing}`}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export default function SSRichText({ value, onChange, disabled = false, label = "Story body" }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; });
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: ptToTiptap(value),
    editable: !disabled,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: "ss-prose min-h-[420px] px-4 py-3 outline-none", "aria-label": label, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: ed }) => changeRef.current?.(tiptapToPt(ed.getJSON())),
  });
  const st = useEditorState({
    editor,
    selector: ({ editor: ed }) => ed ? ({
      p: ed.isActive("paragraph"), h2: ed.isActive("heading", { level: 2 }), h3: ed.isActive("heading", { level: 3 }), quote: ed.isActive("blockquote"),
      bold: ed.isActive("bold"), italic: ed.isActive("italic"), link: ed.isActive("link"), undo: ed.can().undo(), redo: ed.can().redo(),
    }) : {},
  }) || {};
  useEffect(() => { if (editor && editor.isEditable === disabled) editor.setEditable(!disabled); }, [editor, disabled]);
  if (!editor) return null;
  const chain = () => editor.chain().focus();
  const insert = (type, attrs) => chain().insertContent(attrs ? { type, attrs } : { type }).run();
  const setLink = () => {
    const prev = editor.getAttributes("link").href || "";
    const raw = window.prompt("Link address (https://… or mailto:…). Leave empty to remove the link.", prev);
    if (raw === null) return;
    if (!raw.trim()) { chain().extendMarkRange("link").unsetLink().run(); return; }
    const href = sanitizeHref(raw);
    if (!href) { toast.error("Use an address starting with https://, http:// or mailto:."); return; }
    chain().extendMarkRange("link").setLink({ href }).run();
  };
  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const { dataUrl, filename } = await prepareImage(file);
      const out = await ssApi.uploadImage(dataUrl, filename);
      if (!out?.assetId) throw new Error("The upload didn't return an image. Try again.");
      insert("ssImage", { assetId: out.assetId, url: out.url || "", alt: "" });
    } catch (err) { toast.error(err); } finally { setUploading(false); }
  };
  const off = disabled;
  return (
    <div className="overflow-hidden rounded-[10px] border border-[#E3E0EE] bg-white focus-within:border-[#D6308C]">
      {!disabled && (
        <div role="toolbar" aria-label="Formatting" className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 border-b border-[#F0EEF6] bg-white px-2 py-1.5">
          <Tool icon={Pilcrow} label="Paragraph" active={st.p && !st.quote} disabled={off} onClick={() => chain().setParagraph().run()} />
          <Tool icon={Heading2} label="Heading (H2)" active={st.h2} disabled={off} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
          <Tool icon={Heading3} label="Subheading (H3)" active={st.h3} disabled={off} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
          <Tool icon={TextQuote} label="Quote" active={st.quote} disabled={off} onClick={() => chain().toggleBlockquote().run()} />
          <span className="mx-1 h-5 w-px bg-[#E3E0EE]" aria-hidden="true" />
          <Tool icon={Bold} label="Bold" active={st.bold} disabled={off} onClick={() => chain().toggleBold().run()} />
          <Tool icon={Italic} label="Italic" active={st.italic} disabled={off} onClick={() => chain().toggleItalic().run()} />
          <Tool icon={Link2} label="Link" active={st.link} disabled={off} onClick={setLink} />
          <span className="mx-1 h-5 w-px bg-[#E3E0EE]" aria-hidden="true" />
          <Tool icon={Building2} label="Insert a startup card" disabled={off} onClick={() => insert("startupCard", { startupSlug: "" })} />
          <Tool icon={Table2} label="Insert a funding table" disabled={off} onClick={() => insert("fundingTable", { roundIds: [] })} />
          <Tool icon={Quote} label="Insert a pull quote" disabled={off} onClick={() => insert("pullQuote", { text: "", attribution: "" })} />
          <Tool icon={Megaphone} label="Insert the Get featured box" disabled={off} onClick={() => insert("featureCta")} />
          <Tool icon={ImagePlus} label={uploading ? "Uploading the image…" : "Insert an image"} disabled={off || uploading} onClick={() => fileRef.current?.click()} />
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickImage} />
          <span className="ml-auto flex">
            <Tool icon={Undo2} label="Undo" disabled={off || !st.undo} onClick={() => chain().undo().run()} />
            <Tool icon={Redo2} label="Redo" disabled={off || !st.redo} onClick={() => chain().redo().run()} />
          </span>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
