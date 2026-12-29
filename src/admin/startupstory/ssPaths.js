/* Pure path builders and answer readers for the StartupStory calls (ssApi.js). No imports from ../api.js, so the
   node tests can load them (ssPaths.test.mjs). */
import { SS_BRAND } from "./ssRights.js";

export const SS = "/console/ss";

/** "?a=1&b=x" from an object; empty, null and undefined values are left out. "" when nothing is left. */
export function qs(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** A console path with its query: ssPath("/startups", { q: "x", page: 2 }) → "/console/ss/startups?q=x&page=2". */
export const ssPath = (path, params) => `${SS}${path}${qs(params)}`;

/** A content-proxy path for the StartupStory brand: cmsPath("story", "abc", "stage") → "/cms/story/abc/stage?brand=startupstory". */
export function cmsPath(type, id = "", action = "", params = {}) {
  const parts = ["/cms", type, id && encodeURIComponent(id), action].filter(Boolean).join("/");
  return `${parts}${qs({ brand: SS_BRAND, ...params })}`;
}

/** The id a row carries (Mongo `_id` or `id`, Sanity `_id`). */
export const idOf = (row) => String(row?._id ?? row?.id ?? "");

/** A list answer's rows: { items } (the console's lists) or a bare array (the content proxy). */
export const itemsOf = (data) => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []);

export const PUBLIC_TAXONOMY = "/public/taxonomy/5x5";
export const PUBLIC_CELLS = "/public/ss/cells/summary";

/* The upload parameters POST /interviews returns are Cloudinary's signed-upload fields. These keys describe where
   to send them; every other key is a form field Cloudinary checks against the signature. */
const UPLOAD_META = new Set(["uploadUrl", "url", "cloudName", "cloud_name", "resourceType", "resource_type", "apiKey", "api_key", "publicId", "public_id"]);

/** Cloudinary's upload address and form fields from the signed parameters. Pure (tested). */
export function cloudinaryRequest(upload = {}) {
  const u = upload || {};
  const cloud = u.cloudName || u.cloud_name || "";
  const kind = u.resourceType || u.resource_type || "video"; // audio uploads are Cloudinary "video" resources
  const url = u.uploadUrl || u.url || (cloud ? `https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload` : "");
  const fields = {};
  const apiKey = u.apiKey || u.api_key;
  if (apiKey) fields.api_key = String(apiKey);
  const publicId = u.publicId || u.public_id;
  if (publicId) fields.public_id = String(publicId);
  const extra = u.params && typeof u.params === "object" ? u.params : u;
  for (const [k, v] of Object.entries(extra)) {
    if (UPLOAD_META.has(k) || k === "params" || v === undefined || v === null || typeof v === "object") continue;
    fields[k] = String(v);
  }
  return { url, fields };
}

