import { Link } from "react-router-dom";
import { BadgeDollarSign, Building2, Inbox, Mail, Mic2, Newspaper, PenLine, Plus, UserCheck, Users } from "lucide-react";
import { useApi } from "../hooks";
import { Card, PageHeader, SectionTitle, StatTile, TableWrap, focusRing } from "../ui";
import { ListState, SSPage } from "./SSParts";
import { useSS } from "./ssContext";
import { idOf, ssPath } from "./ssPaths";
import { shortDate } from "./ssFormat";

/* StartupStory › Overview: the week on startupstory.ca (GET /console/ss/overview) and the jobs people start most.
   Writers get no lead or revenue numbers (the server leaves them out). */

function Shortcut({ to, icon, title, body }) {
  const Icon = icon;
  return (
    <Link to={to} className={`flex items-start gap-3 rounded-xl border border-[#E3E0EE] bg-white p-4 transition hover:bg-[#F6F5FA] ${focusRing}`}>
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FBE9F3] text-[#9D1D63]"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[#151035]">{title}</span>
        <span className="block text-xs text-ttfc-muted">{body}</span>
      </span>
    </Link>
  );
}

function Overview() {
  const ss = useSS();
  const { data, error, loading, reload } = useApi(ssPath("/overview"));
  const ending = data?.placementsEndingSoon || [];
  return (
    <>
      <PageHeader title="StartupStory" description="The week on startupstory.ca: stories, startups, submissions and placements. Pick a job below, or a page from the menu." />
      <ListState loading={loading && !data} error={!data && error} onRetry={reload}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatTile label="Stories published, 7 days" value={data?.storiesPublished7d} icon={Newspaper} to="/admin/ss/stories" />
          <StatTile label="New startups, 7 days" value={data?.startupsNew7d} icon={Building2} to="/admin/ss/startups" />
          <StatTile label="Claimed profiles" value={data?.startupsClaimed} icon={UserCheck} />
          {data?.leadsQualified !== undefined && <StatTile label="Qualified leads" value={data.leadsQualified} icon={BadgeDollarSign} to="/admin/ss/leads" />}
          <StatTile label="Daily Story subscribers" value={data?.subscribers} icon={Mail} />
          <StatTile label="New submissions" value={data?.submissionsNew} icon={Inbox} to="/admin/ss/submissions" tone={data?.submissionsNew ? "pink" : "neutral"} hint={data?.submissionsNew ? "Waiting for a look" : undefined} />
        </div>
      </ListState>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <SectionTitle hint="Sponsored and featured spots that end in the next days. Renew or let them end.">Placements ending soon</SectionTitle>
          {!data ? <p className="text-sm text-ttfc-muted">{error ? "Not loaded." : "Loading…"}</p> : !ending.length ? (
            <p className="text-sm text-ttfc-muted">Nothing ends soon.</p>
          ) : (
            <TableWrap>
              <thead><tr><th>Placement</th><th>On</th><th>Sponsor</th><th>Ends</th></tr></thead>
              <tbody>
                {ending.map((p) => (
                  <tr key={idOf(p)}>
                    <td className="font-semibold">{p.typeName || p.typeKey}</td>
                    <td className="text-ttfc-muted">{[p.targetType, p.targetId].filter(Boolean).join(": ")}</td>
                    <td>{p.sponsorName || "—"}</td>
                    <td className="whitespace-nowrap">{shortDate(p.endsAt)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          {ss.can("placements.book") && <Link to="/admin/ss/placements" className="mt-3 inline-block text-sm font-semibold text-ttfc-pink hover:underline">All placements</Link>}
        </Card>
        <div className="flex flex-col gap-3">
          <Shortcut to="/admin/ss/stories/new" icon={PenLine} title="Write a story" body="Start a draft in the Story editor." />
          <Shortcut to="/admin/ss/interviews" icon={Mic2} title="Upload an interview" body="Audio in, transcript and a first draft out." />
          <Shortcut to="/admin/ss/startups" icon={Plus} title="Add a startup" body="Or import a CSV into the directory." />
          {ss.can("staff") && <Shortcut to="/admin/ss/staff" icon={Users} title="Invite a writer or editor" body="StartupStory staff and what each role can do." />}
        </div>
      </div>
    </>
  );
}

export default function SSOverview() {
  return <SSPage><Overview /></SSPage>;
}
