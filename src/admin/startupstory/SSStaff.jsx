import { useState } from "react";
import { Check, Minus, UserPlus, Users } from "lucide-react";
import { useApi } from "../hooks";
import { useToast } from "../toastContext";
import { Badge, Button, Card, Field, Input, Modal, PageHeader, SectionTitle, Select, TableWrap } from "../ui";
import { ListState, RoleBadge, SSPage } from "./SSParts";
import { ssApi } from "./ssApi";
import { idOf, itemsOf, ssPath } from "./ssPaths";
import { shortDateTime } from "./ssFormat";
import { RIGHTS_TABLE, SS_ROLES, SS_ROLE_LABELS } from "./ssRights";

/* =========================================================
   StartupStory › Staff & rights (admins). The people who work on
   startupstory.ca: StartupStory accounts sign in to the same panel at
   /admin and see StartupStory only. Invite someone (they get the
   panel's usual invite email), change a role, and read what each role
   can do. TTFC staff are StartupStory admins already and aren't
   changed here.
========================================================= */

function Invite({ open, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", brandRole: "writer" });
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const ok = form.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const send = async () => {
    setBusy(true);
    try {
      await ssApi.invite({ name: form.name.trim(), email: form.email.trim().toLowerCase(), brandRole: form.brandRole });
      toast.success(`Invite sent to ${form.email.trim()}.`);
      setForm({ name: "", email: "", brandRole: "writer" });
      onDone();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={() => !busy && onClose()} title="Invite to StartupStory" description="They get an email to set a password, then sign in at /admin and see StartupStory only."
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" icon={UserPlus} loading={busy} disabled={!ok} onClick={send}>Send invite</Button></>}>
      <div className="flex flex-col gap-4">
        <Field label="Name" required>{(id) => <Input id={id} value={form.name} autoComplete="off" onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label="Email" required>{(id) => <Input id={id} type="email" value={form.email} autoComplete="off" onChange={(e) => set({ email: e.target.value })} />}</Field>
        <Field label="Role" hint="Writers draft; editors also publish and run the site; admins also manage staff and prices.">
          {(id) => <Select id={id} value={form.brandRole} onChange={(e) => set({ brandRole: e.target.value })}>{SS_ROLES.map((r) => <option key={r} value={r}>{SS_ROLE_LABELS[r]}</option>)}</Select>}
        </Field>
      </div>
    </Modal>
  );
}

const Cell = ({ v }) => (v === true ? <Check className="h-4 w-4 text-[#166534]" aria-label="Yes" /> : v === false ? <Minus className="h-4 w-4 text-[#8A86A0]" aria-label="No" /> : <span className="text-xs font-semibold text-[#92400E]">{v}</span>);

function Staff() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi(ssPath("/staff"));
  const [inviting, setInviting] = useState(false);
  const [busy, setBusy] = useState("");
  const rows = itemsOf(data);
  const change = async (p, brandRole) => {
    setBusy(idOf(p));
    try {
      await ssApi.setStaffRole(idOf(p), brandRole);
      setData((d) => (d ? { ...d, items: itemsOf(d).map((r) => (idOf(r) === idOf(p) ? { ...r, brandRole } : r)) } : d));
      toast.success(`${p.name || p.email} is now ${SS_ROLE_LABELS[brandRole].toLowerCase()}.`);
    } catch (err) { toast.error(err); } finally { setBusy(""); }
  };
  return (
    <>
      <PageHeader title="Staff & rights" description="Who works on startupstory.ca and what each role can do. StartupStory accounts see StartupStory only."
        actions={<Button variant="primary" icon={UserPlus} onClick={() => setInviting(true)}>Invite someone</Button>} />
      <ListState loading={loading && !data} error={!data && error} onRetry={reload} empty={!rows.length} emptyIcon={Users}
        emptyTitle="Nobody yet" emptyBody="Invite your first writer or editor.">
        <TableWrap>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last signed in</th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const ttfc = p.isTtfcStaff || p.role === "admin";
              return (
                <tr key={idOf(p)}>
                  <td className="font-semibold">{p.name || "—"}{p.invitedAt && !p.lastLoginAt && <Badge tone="warn" className="ml-2">Invited</Badge>}</td>
                  <td>{p.email}</td>
                  <td>
                    {ttfc ? <span className="flex items-center gap-1.5"><RoleBadge role="admin" /><span className="text-xs text-ttfc-muted">TTFC staff</span></span> : (
                      <Select aria-label={`Role of ${p.name || p.email}`} value={p.brandRole || "writer"} disabled={busy === idOf(p)} onChange={(e) => change(p, e.target.value)} className="w-36">
                        {SS_ROLES.map((r) => <option key={r} value={r}>{SS_ROLE_LABELS[r]}</option>)}
                      </Select>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-ttfc-muted">{shortDateTime(p.lastLoginAt) || "Never"}</td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      </ListState>
      <Card className="mt-6">
        <SectionTitle hint="The server checks every one of these; the panel hides what a role can't use.">What each role can do</SectionTitle>
        <TableWrap>
          <thead><tr><th>Right</th>{SS_ROLES.map((r) => <th key={r}>{SS_ROLE_LABELS[r]}</th>)}</tr></thead>
          <tbody>
            {RIGHTS_TABLE.map((row) => (
              <tr key={row.label}><td>{row.label}</td>{SS_ROLES.map((r) => <td key={r}><Cell v={row[r]} /></td>)}</tr>
            ))}
          </tbody>
        </TableWrap>
        <p className="mt-3 text-xs text-ttfc-muted">Writers never see deal values, offering prices or placement revenue.</p>
      </Card>
      <Invite open={inviting} onClose={() => setInviting(false)} onDone={() => { setInviting(false); reload(); }} />
    </>
  );
}

export default function SSStaff() {
  return <SSPage min="admin"><Staff /></SSPage>;
}
