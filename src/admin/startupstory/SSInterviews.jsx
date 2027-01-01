import { useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, FileAudio, Mic2, PenLine, Quote, Sparkles, Upload, XCircle } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PageHeader, SectionTitle, Textarea, focusRing } from "../ui";
import { ListState, Pager, SSPage, SearchBox, StartupPicker } from "./SSParts";
import { ssApi, uploadToCloudinary } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { INTERVIEW_STATUSES, clock, labelIn, quotePieces, shortDateTime } from "./ssFormat";

/* =========================================================
   StartupStory › Interviews (Dec 29 2026). A founder interview from
   audio to a first draft:
     1. New interview: the startup, the founder's consent, the audio.
        The audio goes straight to Cloudinary with signed parameters
        from POST /console/ss/interviews; PATCH saves where it is.
     2. Transcribe (AssemblyAI, speakers labelled). The page checks
        every few seconds until it is done.
     3. Draft with Claude: headline options, a dek, the body and
        pull quotes, in the house style.
     4. Check the quotes: every quotation in the draft must be in the
        transcript word for word (POST …/quote-check).
     5. Open in Story editor: a draft story is made from it.
   Interviews are private: never on the website or sent to Sanity.
========================================================= */

const TONE = { uploaded: "neutral", transcribing: "purple", transcribed: "good", drafting: "purple", drafted: "good", failed: "bad" };
const WORKING = ["transcribing", "drafting"];
const SPEAKER_TONES = ["#5B21B6", "#9D1D63", "#166534", "#9A3412", "#1E40AF"];
const interviewOf = (data) => (data && typeof data === "object" && data.interview && typeof data.interview === "object" ? data.interview : data);
const startupName = (iv) => iv?.startup?.name || iv?.startupName || iv?.storySlug || "Interview";

function NewInterview({ open, onClose, onCreated }) {
  const toast = useToast();
  const [startup, setStartup] = useState({ id: "", name: "" });
  const [storySlug, setStorySlug] = useState("");
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const reset = () => { setStartup({ id: "", name: "" }); setStorySlug(""); setConsent(false); setFile(null); setProgress(null); };
  const close = () => { if (!busy) { reset(); onClose(); } };
  const submit = async () => {
    setBusy(true);
    try {
      const out = await ssApi.createInterview({ startupId: startup.id, ...(storySlug.trim() ? { storySlug: storySlug.trim() } : {}), consentAt: new Date().toISOString() });
      const iv = interviewOf(out);
      setProgress(0);
      const up = await uploadToCloudinary(file, out?.upload, setProgress);
      const saved = await ssApi.updateInterview(idOf(iv), { audioUrl: up.secure_url || up.url, audioPublicId: up.public_id, ...(up.duration ? { durationSec: Math.round(up.duration) } : {}) });
      toast.success("Audio uploaded. Transcribe it when you're ready.");
      reset();
      onCreated(interviewOf(saved) || iv);
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={close} title="New interview" description="The audio stays private to the newsroom. It is deleted automatically after the story is done."
      footer={<>
        <Button onClick={close} disabled={busy}>Cancel</Button>
        <Button variant="primary" icon={Upload} loading={busy} disabled={!startup.id || !consent || !file} onClick={submit}>
          {busy && progress !== null ? `Uploading ${Math.round(progress * 100)}%` : "Upload"}
        </Button>
      </>}>
      <div className="flex flex-col gap-4">
        <Field label="Startup" required hint="Not in the directory yet? Add it in Startup directory first.">
          {(id) => <StartupPicker id={id} value={startup.id} label={startup.name} onChange={(v, s) => setStartup({ id: v, name: s?.name || "" })} />}
        </Field>
        <Field label="Story address (optional)" hint="If the story already exists, its address, e.g. acme-raises-5m.">
          {(id) => <Input id={id} value={storySlug} onChange={(e) => setStorySlug(e.target.value)} />}
        </Field>
        <Field label="Audio" required hint="MP3, M4A or WAV of the interview.">
          {(id) => <input id={id} type="file" accept="audio/*,.m4a,.mp3,.wav" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm" />}
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-[#151035]">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
          <span>The founder agreed to be recorded, and to the recording being transcribed for this story.</span>
        </label>
        {progress !== null && <div className="h-1.5 overflow-hidden rounded-full bg-[#F1F0F5]"><div className="h-1.5 bg-[#D6308C]" style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
      </div>
    </Modal>
  );
}

function Transcript({ segments, onSeek }) {
  const [find, setFind] = useState("");
  const speakers = useMemo(() => [...new Set(segments.map((s) => s.speaker).filter(Boolean))], [segments]);
  const term = find.trim().toLowerCase();
  const rows = term ? segments.filter((s) => String(s.text || "").toLowerCase().includes(term)) : segments;
  return (
    <div>
      <SearchBox value={find} onChange={setFind} placeholder="Find in the transcript" className="mb-3 max-w-xs" />
      <ol className="flex max-h-[560px] flex-col gap-2.5 overflow-y-auto pr-1">
        {rows.map((s, i) => (
          <li key={`${s.start}-${i}`} className="grid grid-cols-[64px_1fr] gap-2 text-sm">
            <button type="button" onClick={() => onSeek(s.start)} className={`h-6 rounded-md bg-[#F6F5FA] text-xs font-semibold tabular-nums text-[#4A4566] hover:bg-[#EDE9FE] ${focusRing}`} title="Play from here">{clock(s.start)}</button>
            <p className="leading-relaxed text-[#151035]">
              <b style={{ color: SPEAKER_TONES[Math.max(0, speakers.indexOf(s.speaker)) % SPEAKER_TONES.length] }}>{s.speaker || "Speaker"}: </b>{s.text}
            </p>
          </li>
        ))}
        {!rows.length && <li className="text-sm text-ttfc-muted">No line has those words.</li>}
      </ol>
    </div>
  );
}

function Detail({ id }) {
  const toast = useToast();
  const navigate = useNavigate();
  const audio = useRef(null);
  const [notes, setNotes] = useState("");
  const [headline, setHeadline] = useState(0);
  const [quotes, setQuotes] = useState(null);
  const [busy, setBusy] = useState("");
  const [polling, setPolling] = useState(false);
  const res = useApi(ssPath(`/interviews/${encodeURIComponent(id)}`), { interval: polling ? 5000 : undefined });
  const iv = interviewOf(res.data);
  const working = WORKING.includes(iv?.status);
  if (working !== polling && iv) setPolling(working);

  if (res.loading && !iv) return <LoadingState />;
  if (!iv) return <ErrorState error={res.error} onRetry={res.reload} />;
  const segments = iv.transcript?.segments || [];
  const draft = iv.draft || null;
  const seek = (t) => { if (audio.current && Number.isFinite(Number(t))) { audio.current.currentTime = Number(t); audio.current.play().catch(() => {}); } };
  const act = async (key, fn, msg) => {
    setBusy(key);
    try { const out = await fn(); if (msg) toast.success(msg); res.reload(); return out; } catch (err) { toast.error(err); return null; } finally { setBusy(""); }
  };
  const transcribe = () => act("transcribe", () => ssApi.transcribe(id), "Transcribing. This page updates by itself.");
  const makeDraft = () => act("draft", () => ssApi.draft(id, notes.trim() ? { notes: notes.trim() } : {}), "Claude is drafting. This page updates by itself.").then(() => { setQuotes(null); setHeadline(0); });
  const checkQuotes = () => act("quotes", async () => { const out = await ssApi.quoteCheck(id, draft?.bodyMarkdown || ""); setQuotes(out?.quotes || []); return out; });
  const toStory = () => act("story", async () => {
    // The server reads { title } (the chosen headline). A 409 with a storyId: this interview already has its story.
    const out = await ssApi.toStory(id, draft?.headlines?.[headline] ? { title: draft.headlines[headline] } : {})
      .catch((err) => { if (err?.status === 409 && err?.data?.storyId) return { storyId: err.data.storyId }; throw err; });
    if (out?.storyId) navigate(`/admin/ss/stories/${encodeURIComponent(out.storyId)}`);
    else throw new Error("The story wasn't made. Try again.");
    return out;
  }, "Draft story made. Edit it here.");
  const found = quotes ? quotes.filter((q) => q.found).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-[#151035]">{startupName(iv)}</h2>
          <Badge tone={TONE[iv.status] || "neutral"}>{labelIn(INTERVIEW_STATUSES, iv.status)}</Badge>
          <span className="text-xs text-ttfc-muted">{[iv.writerName, iv.durationSec ? clock(iv.durationSec) : "", shortDateTime(iv.createdAt)].filter(Boolean).join(" · ")}</span>
          <span className="ml-auto flex flex-wrap gap-2">
            {["uploaded", "failed", "transcribed", "drafted"].includes(iv.status) && iv.audioUrl && (
              <Button size="sm" icon={FileAudio} loading={busy === "transcribe"} disabled={!!busy} onClick={transcribe}>{segments.length ? "Transcribe again" : "Transcribe"}</Button>
            )}
          </span>
        </div>
        {iv.status === "failed" && iv.error && <Banner tone="danger" className="mt-3" title="That didn't work">{iv.error}</Banner>}
        {working && <p className="mt-3 text-sm text-ttfc-muted" role="status">{iv.status === "transcribing" ? "Transcribing the audio…" : "Claude is writing a draft…"} This page updates by itself.</p>}
        {iv.audioUrl ? <audio ref={audio} src={iv.audioUrl} controls preload="metadata" className="mt-3 w-full" /> : <p className="mt-3 text-sm text-ttfc-muted">No audio uploaded yet.</p>}
      </Card>

      <div className="grid items-start gap-4 2xl:grid-cols-2">
        <Card>
          <SectionTitle hint="Click a time to play from there.">Transcript</SectionTitle>
          {segments.length ? <Transcript segments={segments} onSeek={seek} /> : <p className="text-sm text-ttfc-muted">{iv.status === "transcribing" ? "On its way." : "Transcribe the audio to see it here."}</p>}
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionTitle hint="In the StartupStory house style. A starting point: check every fact.">Claude's draft</SectionTitle>
          {segments.length > 0 && (
            <div className="flex flex-col gap-2">
              <Field label="Notes for the draft (optional)" hint="The angle, what to lead with, anything the founder asked to keep out.">
                {(fid) => <Textarea id={fid} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}
              </Field>
              <Button icon={Sparkles} loading={busy === "draft"} disabled={!!busy || working} onClick={makeDraft} className="self-start">{draft ? "Draft again" : "Draft with Claude"}</Button>
            </div>
          )}
          {draft ? (
            <>
              {Array.isArray(draft.headlines) && draft.headlines.length > 0 && (
                <fieldset>
                  <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Headline options</legend>
                  <div className="flex flex-col gap-1.5">
                    {draft.headlines.map((h, i) => (
                      <label key={i} className="flex items-start gap-2 text-sm text-[#151035]">
                        <input type="radio" name={`headline-${id}`} checked={headline === i} onChange={() => setHeadline(i)} className="mt-1" /> {h}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {draft.dek && <p className="text-sm italic text-[#4A4566]">{draft.dek}</p>}
              <div className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-[10px] bg-[#F6F5FA] p-3.5 text-sm leading-relaxed text-[#151035]">
                {quotes ? quotePieces(draft.bodyMarkdown, quotes).map((p, i) => (p.quote ? (
                  <mark key={i} className={p.quote.found ? "rounded bg-[#DCFCE7] text-[#166534]" : "rounded bg-[#FEE2E2] text-[#991B1B]"} title={p.quote.found ? `In the transcript at ${clock(p.quote.start)}` : "Not in the transcript word for word"}>{p.text}</mark>
                ) : <span key={i}>{p.text}</span>)) : draft.bodyMarkdown}
              </div>
              {Array.isArray(draft.pullQuotes) && draft.pullQuotes.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Pull quotes</p>
                  <ul className="flex flex-col gap-1.5">
                    {draft.pullQuotes.map((q, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm"><Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#8A86A0]" aria-hidden="true" />
                        <span className="flex-1">{q.text}</span>
                        {q.start !== undefined && q.start !== null && <button type="button" onClick={() => seek(q.start)} className="text-xs font-semibold text-ttfc-pink">{clock(q.start)}</button>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {quotes && (
                <Banner tone={found === quotes.length ? "good" : "warn"} icon={found === quotes.length ? CheckCircle2 : XCircle}
                  title={quotes.length ? `${found} of ${quotes.length} quotes are in the transcript word for word` : "The draft has no quotes"}>
                  {found < quotes.length && "Fix the red ones before the story goes out: quote exactly, or paraphrase without quotation marks."}
                </Banner>
              )}
              <div className="flex flex-wrap gap-2 border-t border-[#F0EEF6] pt-3">
                <Button icon={CheckCircle2} loading={busy === "quotes"} disabled={!!busy} onClick={checkQuotes}>Check the quotes</Button>
                <Button variant="primary" icon={PenLine} loading={busy === "story"} disabled={!!busy} onClick={toStory}>Open in Story editor</Button>
              </div>
            </>
          ) : !segments.length ? <p className="text-sm text-ttfc-muted">Transcribe first; then Claude can draft.</p> : null}
        </Card>
      </div>
    </div>
  );
}

function Interviews() {
  const [params, setParams] = useSearchParams();
  const open = params.get("open") || "";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim(), 300);
  const { data, error, loading, reload } = useApi(ssPath("/interviews", { q: term, page }));
  const rows = itemsOf(data);
  const pick = (id) => setParams(id ? { open: id } : {}, { replace: true });
  return (
    <>
      <PageHeader title="Interviews" description="Founder interviews from audio to a first draft: upload, transcribe, draft with Claude, check the quotes, then open it in the Story editor. Private to the newsroom."
        actions={<Button variant="primary" icon={Mic2} onClick={() => setCreating(true)}>New interview</Button>} />
      <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div>
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by startup" className="mb-3" />
          <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Mic2}
            emptyTitle={term ? "No interviews match" : "No interviews yet"} emptyBody={term ? "Try another name." : "Upload the first one with New interview."}>
            <ul className="flex flex-col gap-1.5">
              {rows.map((iv) => {
                const id = idOf(iv);
                const on = id === open;
                return (
                  <li key={id}>
                    <button type="button" onClick={() => pick(id)} aria-current={on ? "true" : undefined}
                      className={`flex w-full flex-col items-start gap-1 rounded-[10px] border px-3 py-2.5 text-left ${on ? "border-[#151035] bg-[#151035] text-white" : "border-[#E3E0EE] bg-white hover:bg-[#F6F5FA]"} ${focusRing}`}>
                      <span className="flex w-full items-center gap-2"><b className="truncate text-sm">{startupName(iv)}</b><Badge tone={TONE[iv.status] || "neutral"} className="ml-auto">{labelIn(INTERVIEW_STATUSES, iv.status)}</Badge></span>
                      <span className={`text-xs ${on ? "text-white/75" : "text-ttfc-muted"}`}>{[iv.writerName, shortDateTime(iv.createdAt)].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pager page={data?.page || page} pages={data?.pages} onPage={setPage} />
          </ListState>
        </div>
        {open ? <Detail key={open} id={open} /> : <EmptyState icon={FileAudio} title="Pick an interview" body="Or upload a new one. Its transcript and Claude's draft appear here." />}
      </div>
      <NewInterview open={creating} onClose={() => setCreating(false)} onCreated={(iv) => { setCreating(false); reload(); if (idOf(iv)) pick(idOf(iv)); }} />
    </>
  );
}

export default function SSInterviews() {
  return <SSPage><Interviews /></SSPage>;
}
