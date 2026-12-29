import { useState } from "react";
import { Ban, Check, Inbox, RotateCcw, ShieldAlert } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Tabs, focusRing } from "../ui";
import { ListState, Pager, SSPage, SearchBox } from "./SSParts";
import { useSS } from "./ssContext";
import { useTaxonomy } from "./ssHooks";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { SUBMISSION_STATUSES, keyLabel, labelIn, shortDateTime, showValue, submissionFields, submissionValue } from "./ssFormat";

/* =========================================================
   StartupStory › Get-featured submissions: what founders send from
   startupstory.ca/get-featured (form "startupstory-feature"). Each
   arrives with a draft Startup and a new Lead. Everyone reads them;
   editors and admins shortlist, decline or mark spam
   (PATCH /console/ss/submissions/:id). Shortlisting moves the lead to
   Contacted and publishes the startup's profile.
========================================================= */

const TONE = { new: "pink", shortlisted: "good", declined: "neutral", spam: "bad" };
const ACTIONS = {
  shortlisted: { label: "Shortlist", icon: Check, variant: "primary", confirm: "Shortlist this startup?", body: "Its lead moves to Contacted, and its startup profile is published on startupstory.ca." },
  declined: { label: "Decline", icon: Ban, variant: "secondary" },
  spam: { label: "Spam", icon: ShieldAlert, variant: "ghost" },
  new: { label: "Back to New", icon: RotateCcw, variant: "ghost" },
};

function Detail({ sub, onChanged }) {
  const ss = useSS();
  const toast = useToast();
  const tax = useTaxonomy();
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null);
  const status = sub.status || "new";
  const run = async (next) => {
    setBusy(next);
    try { const out = await ssApi.setSubmission(idOf(sub), next, next === "shortlisted" ? { publishStartup: true } : {}); toast.success(`Marked ${labelIn(SUBMISSION_STATUSES, next).toLowerCase()}.`); onChanged(out?.id ? out : { ...sub, status: next }); }
    catch (err) { toast.error(err); throw err; } finally { setBusy(""); }
  };
  const fields = submissionFields(sub).map((f) => {
    if (f.key === "pillar") return { ...f, value: keyLabel(tax.pillars, f.value) };
    if (f.key === "sector") return { ...f, value: keyLabel(tax.sectors, f.value) };
    return f;
  });
  const company = submissionValue(sub, "company") || "Submission";
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-[#151035]">{company}</h2>
        <Badge tone={TONE[status]}>{labelIn(SUBMISSION_STATUSES, status)}</Badge>
        <span className="text-xs text-ttfc-muted">Received {shortDateTime(sub.createdAt)}</span>
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[160px_1fr]">
        {fields.map((f) => (
          <div key={f.key} className="contents">
            <dt className="text-xs font-semibold text-[#6B6688]">{f.label}</dt>
            <dd className="whitespace-pre-wrap text-sm text-[#151035]">
              {f.key === "website" && f.value ? <a href={/^https?:/i.test(f.value) ? f.value : `https://${f.value}`} target="_blank" rel="noopener noreferrer" className="text-ttfc-pink hover:underline">{f.value}</a>
                : f.key === "email" && f.value ? <a href={`mailto:${f.value}`} className="text-ttfc-pink hover:underline">{f.value}</a>
                  : showValue(f.value) || "—"}
            </dd>
          </div>
        ))}
      </dl>
      {ss.can("submissions.status") ? (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#F0EEF6] pt-4">
          {Object.entries(ACTIONS).filter(([k]) => k !== status && (k !== "new" || status !== "new")).map(([k, a]) => (
            <Button key={k} variant={a.variant} icon={a.icon} loading={busy === k} disabled={!!busy}
              onClick={() => (a.confirm ? setConfirm(k) : run(k).catch(() => {}))}>{a.label}</Button>
          ))}
        </div>
      ) : <p className="mt-5 border-t border-[#F0EEF6] pt-4 text-xs text-ttfc-muted">Editors and admins shortlist or decline submissions.</p>}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} tone="default" confirmLabel={ACTIONS[confirm]?.label || "Confirm"}
        title={ACTIONS[confirm]?.confirm} body={ACTIONS[confirm]?.body} onConfirm={() => run(confirm)} />
    </Card>
  );
}

function Submissions() {
  const [status, setStatus] = useState("new");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState("");
  const term = useDebounced(q.trim(), 300);
  const { data, error, loading, reload, setData } = useApi(ssPath("/submissions", { status, q: term, page }));
  const rows = itemsOf(data);
  const current = rows.find((r) => idOf(r) === open);
  const onChanged = (row) => {
    setData((d) => (d ? { ...d, items: itemsOf(d).map((r) => (idOf(r) === idOf(row) ? { ...r, ...row } : r)) } : d));
    reload();
  };
  return (
    <>
      <PageHeader title="Get-featured submissions" description="Founders asking to be featured, from startupstory.ca/get-featured. Each one also arrives as a draft startup and a new lead." />
      <Tabs label="Submission status" value={status} onChange={(v) => { setStatus(v); setPage(1); setOpen(""); }}
        tabs={SUBMISSION_STATUSES.map((x) => ({ key: x.value, label: x.label, count: data?.counts?.[x.value] }))} />
      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div>
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Company, founder or email" className="mb-3" />
          <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Inbox}
            emptyTitle={term ? "Nothing matches" : `No ${labelIn(SUBMISSION_STATUSES, status).toLowerCase()} submissions`} emptyBody={status === "new" && !term ? "New ones arrive here from the Get featured form." : undefined}>
            <ul className="flex flex-col gap-1.5">
              {rows.map((r) => {
                const id = idOf(r);
                const on = id === open;
                return (
                  <li key={id}>
                    <button type="button" onClick={() => setOpen(id)} aria-current={on ? "true" : undefined}
                      className={`flex w-full flex-col items-start gap-0.5 rounded-[10px] border px-3 py-2.5 text-left ${on ? "border-[#151035] bg-[#151035] text-white" : "border-[#E3E0EE] bg-white hover:bg-[#F6F5FA]"} ${focusRing}`}>
                      <b className="text-sm">{submissionValue(r, "company") || "No company name"}</b>
                      <span className={`text-xs ${on ? "text-white/75" : "text-ttfc-muted"}`}>{[submissionValue(r, "founderName"), submissionValue(r, "city"), shortDateTime(r.createdAt)].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pager page={data?.page || page} pages={data?.pages} total={data?.total} onPage={setPage} />
          </ListState>
        </div>
        {current ? <Detail key={open} sub={current} onChanged={onChanged} /> : <EmptyState icon={Inbox} title="Pick a submission" body="Its answers and what to do with it appear here." />}
      </div>
    </>
  );
}

export default function SSSubmissions() {
  return <SSPage><Submissions /></SSPage>;
}
