/* =========================================================
   The Story editor's custom blocks as TipTap nodes (docs/CONTRACT.md
   §4): startupCard, fundingTable, featureCta, pullQuote, image
   (ssImage here, so it never collides with TipTap's own image), and
   ptUnknown, which carries a Portable Text block this editor doesn't
   know through untouched. Each is one block the writer moves or
   deletes whole; its fields are edited in its card (SSBlockViews.jsx).
   portableText.js converts them to and from Portable Text.
========================================================= */
import { Node, ReactNodeViewRenderer, mergeAttributes } from "@tiptap/react";
import { FeatureCtaView, FundingTableView, ImageView, PullQuoteView, StartupCardView, UnknownView } from "./SSBlockViews";

const block = (name, attrs, view) => Node.create({
  name,
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return Object.fromEntries(Object.entries(attrs).map(([k, def]) => [k, { default: def, rendered: false }]));
  },
  parseHTML() { return [{ tag: `div[data-ss-block="${name}"]` }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-ss-block": name })]; },
  addNodeView() { return ReactNodeViewRenderer(view); },
});

export const SS_BLOCKS = [
  block("startupCard", { startupSlug: "" }, StartupCardView),
  block("fundingTable", { roundIds: [] }, FundingTableView),
  block("featureCta", {}, FeatureCtaView),
  block("pullQuote", { text: "", attribution: "" }, PullQuoteView),
  block("ssImage", { assetId: "", url: "", alt: "" }, ImageView),
  block("ptUnknown", { value: null }, UnknownView),
];
