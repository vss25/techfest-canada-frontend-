import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Newspaper, PenLine } from "lucide-react";
import { useApi, useDebounced } from "../hooks";
import { Badge, Button, PageHeader, TableWrap, Tabs } from "../ui";
import { ChangeBadge } from "../cms/workflow";
import { ListState, Pager, SSPage, SearchBox } from "./SSParts";
import { useSS } from "./ssContext";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { STORY_TABS, shortDateTime } from "./ssFormat";

/* StartupStory › Stories: every story from pitch to published (GET /console/ss/stories?status=&q=, drafts and
   published from Sanity; writers see their own). A row opens the Story editor. */

const nameOf = (v) => (v && typeof v === "object" ? v.name || v.title || "" : v || "");
/** A row's section is its document id ("section-the-funding-desk") → "The funding desk". */
const sectionName = (id) => { const t = String(id || "").replace(/^section-/, "").replace(/-/g, " "); return t ? t[0].toUpperCase() + t.slice(1) : ""; };
/** The list row ({ status, hasUnsent, staged }) in the shape ChangeBadge reads. */
const badgeDoc = (s) => ({ hasDraft: !!s.hasUnsent, staged: !!s.staged, unpublished: s.status !== "published" });
const FR = { auto: ["warn", "FR auto"], reviewed: ["good", "FR reviewed"] };

function Stories() {
  const ss = useSS();
  const navigate = useNavigate();
  const [status, setStatus] = useState(STORY_TABS[0].value);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(q.trim(), 300);
  const { data, error, loading, reload } = useApi(ssPath("/stories", { status: status === "all" ? "" : status, q: term, page }));
  const rows = itemsOf(data);
  const counts = data?.counts || {};
  return (
    <>
      <PageHeader
        title="Stories"
        description={ss.can("stories.editAny") ? "Every StartupStory story, from pitch to published. Open one to edit, stage or publish it." : "Your stories, from pitch to published. Save drafts; an editor stages and publishes them."}
        actions={ss.can("stories.create") && <Button variant="primary" icon={PenLine} onClick={() => navigate("/admin/ss/stories/new")}>New story</Button>}
      />
      <Tabs label="Story stages" value={status} onChange={(v) => { setStatus(v); setPage(1); }}
        tabs={STORY_TABS.map((t) => ({ key: t.value, label: t.label, count: counts[t.value] }))} />
      <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search titles and startups" className="mb-4 max-w-sm" />
      <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Newspaper}
        emptyTitle={term ? "No stories match" : `No stories in ${STORY_TABS.find((t) => t.value === status)?.label}`}
        emptyBody={term ? "Try other words." : "Stories move from Drafts to On staging to Published."}>
        <TableWrap>
          <thead><tr><th>Title</th><th>Section</th><th>Started by</th><th>Labels</th><th>{status === "published" ? "Publish time" : "Updated"}</th></tr></thead>
          <tbody>
            {rows.map((s) => {
              const id = idOf(s);
              const fr = FR[s.fr?.status || s.frStatus];
              return (
                <tr key={id}>
                  <td className="max-w-[420px]">
                    <Link to={`/admin/ss/stories/${encodeURIComponent(id)}`} className="font-semibold text-[#151035] hover:underline">{s.title || "Untitled story"}</Link>
                    {s.dek && <p className="truncate text-xs text-ttfc-muted">{s.dek}</p>}
                  </td>
                  <td className="whitespace-nowrap">{(typeof s.section === "string" ? sectionName(s.section) : nameOf(s.section)) || "—"}</td>
                  <td className="whitespace-nowrap">{s.owner || nameOf(s.author) || "—"}</td>
                  <td>
                    <span className="flex flex-wrap gap-1">
                      <ChangeBadge doc={badgeDoc(s)} />
                      {s.placementTypeKey && <Badge tone="orange">{s.placementLabel || (s.sponsorName ? `Sponsored · ${s.sponsorName}` : "Sponsored")}</Badge>}
                      {fr && <Badge tone={fr[0]}>{fr[1]}</Badge>}
                      {s.inDailyStory && <Badge tone="purple">Daily Story</Badge>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-ttfc-muted">{shortDateTime(status === "published" ? s.publishedAt : s.updatedAt || s._updatedAt) || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
        <Pager page={data?.page || page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </ListState>
    </>
  );
}

export default function SSStories() {
  return <SSPage><Stories /></SSPage>;
}
