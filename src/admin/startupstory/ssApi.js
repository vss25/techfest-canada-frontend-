/* =========================================================
   Every call the StartupStory screens make, in one place
   (docs/CONTRACT.md §2, §4, §6). Same server, same staff JWT as
   the rest of the panel (../api.js).
     /console/ss/*                  the console API (requireSS)
     /cms-ss/<type>                 the content proxy (StartupStory's
                                    own Sanity project): stories,
                                    sections, authors, hubs, the
                                    home page and site settings go
                                    save → stage → publish there
     /public/taxonomy/5x5           the 5x5 labels
     /public/ss/cells/summary       startups per 5x5 cell
   Path builders are pure (ssPaths.js, ssPaths.test.mjs); the calls use api.*.
========================================================= */
import { ADMIN_API, ApiError, PASSWORD_REQUIRED, api, getToken } from "../api";
import { cloudinaryRequest, cmsPath, ssPath, PUBLIC_TAXONOMY } from "./ssPaths";

export * from "./ssPaths";

/** POST a file as multipart/form-data (the CSV import). The JSON helper in ../api.js only sends JSON. */
export async function postForm(path, form) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${ADMIN_API}${path}`, { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) window.dispatchEvent(new CustomEvent("ttfc:admin-unauthorized"));
  if (data?.code === PASSWORD_REQUIRED) window.dispatchEvent(new CustomEvent("ttfc:admin-password-required"));
  if (!res.ok) throw new ApiError(data?.error || data?.message || `Request failed (${res.status})`, res.status, data?.code || "", data);
  return data;
}

/** Upload an audio file straight to Cloudinary with the signed parameters, with progress → Cloudinary's answer. */
export function uploadToCloudinary(file, upload, onProgress) {
  const { url, fields } = cloudinaryRequest(upload);
  if (!url || !fields.signature) return Promise.reject(new Error("The server didn't send upload details. Try again, or ask an admin to check the Cloudinary settings."));
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    xhr.onload = () => {
      const data = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300 && (data.secure_url || data.url)) resolve(data);
      else reject(new Error(data?.error?.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("The upload didn't reach Cloudinary. Check your connection and try again."));
    xhr.send(form);
  });
}

/* ---------- The calls ---------- */
export const ssApi = {
  me: () => api.get(ssPath("/me")),
  // Taxonomy (§2)
  taxonomy: () => api.get(PUBLIC_TAXONOMY),
  saveTaxonomy: (body) => api.put(ssPath("/taxonomy"), body),
  // Startups
  createStartup: (body) => api.post(ssPath("/startups"), body),
  updateStartup: (id, body) => api.patch(ssPath(`/startups/${encodeURIComponent(id)}`), body),
  deleteStartup: (id) => api.del(ssPath(`/startups/${encodeURIComponent(id)}`)),
  importStartups: (file) => { const f = new FormData(); f.append("file", file); return postForm(ssPath("/startups/import"), f); },
  // Funding
  createRound: (body) => api.post(ssPath("/funding"), body),
  updateRound: (id, body) => api.patch(ssPath(`/funding/${encodeURIComponent(id)}`), body),
  deleteRound: (id) => api.del(ssPath(`/funding/${encodeURIComponent(id)}`)),
  roundupDraft: () => api.post(ssPath("/funding/roundup-draft")),
  // Interviews
  createInterview: (body) => api.post(ssPath("/interviews"), body),
  updateInterview: (id, body) => api.patch(ssPath(`/interviews/${encodeURIComponent(id)}`), body),
  transcribe: (id) => api.post(ssPath(`/interviews/${encodeURIComponent(id)}/transcribe`)),
  draft: (id, body) => api.post(ssPath(`/interviews/${encodeURIComponent(id)}/draft`), body),
  quoteCheck: (id, text) => api.post(ssPath(`/interviews/${encodeURIComponent(id)}/quote-check`), { text }),
  toStory: (id, body) => api.post(ssPath(`/interviews/${encodeURIComponent(id)}/to-story`), body),
  // Submissions, leads
  // { publishStartup: true } also publishes the submission's startup profile (shortlisting, editors only).
  setSubmission: (id, status, extra = {}) => api.patch(ssPath(`/submissions/${encodeURIComponent(id)}`), { status, ...extra }),
  updateLead: (id, body) => api.patch(ssPath(`/leads/${encodeURIComponent(id)}`), body),
  // Placements
  createPlacementType: (body) => api.post(ssPath("/placement-types"), body),
  updatePlacementType: (key, body) => api.patch(ssPath(`/placement-types/${encodeURIComponent(key)}`), body),
  createPlacement: (body) => api.post(ssPath("/placements"), body),
  updatePlacement: (id, body) => api.patch(ssPath(`/placements/${encodeURIComponent(id)}`), body),
  deletePlacement: (id) => api.del(ssPath(`/placements/${encodeURIComponent(id)}`)),
  // Staff
  staffOptions: () => api.get(ssPath("/staff/options")),
  invite: (body) => api.post(ssPath("/staff/invite"), body),
  setStaffRole: (id, brandRole) => api.patch(ssPath(`/staff/${encodeURIComponent(id)}`), { brandRole }),
  // Content (Sanity, through the proxy, §4). Saves are always drafts: nothing is public until it is published.
  // Every save is unsent work first (the proxy has no straight-to-live edit).
  cmsList: (type) => api.get(cmsPath(type, "", "", { drafts: 1 })),
  cmsGet: (type, id) => api.get(cmsPath(type, id)),
  cmsCreate: (type, body) => api.post(cmsPath(type), body),
  cmsUpdate: (type, id, body) => api.patch(cmsPath(type, id), body),
  cmsStage: (type, id) => api.post(cmsPath(type, id, "stage")),
  cmsPublish: (type, id) => api.post(cmsPath(type, id, "publish")),
  cmsUnpublish: (type, id) => api.post(cmsPath(type, id, "unpublish")),
  cmsDelete: (type, id) => api.del(cmsPath(type, id)),
  uploadImage: (dataUrl, filename) => api.post(cmsPath("upload"), { data: dataUrl, filename }),
};
