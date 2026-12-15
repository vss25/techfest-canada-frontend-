import { useState } from "react";
import { KeyRound, ShieldCheck, Trash2, UserPlus, UserCog } from "lucide-react";
import { useApi } from "../hooks";
import { api } from "../api";
import { useToast } from "../toastContext";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader, PasswordInput, Select, TableWrap, focusRing } from "../ui";
import { ago, initials } from "../format";

const TYPES = [
  { value: "admin", label: "Staff" },
  { value: "volunteer", label: "Volunteer" },
  { value: "brand", label: "ON:SITE editor" },
];
/* A sister site's editor (Dec 15 2026): not staff. In this panel they get the ON:SITE pages and nothing else. */
const BRAND_HINT = "For someone from ON:SITE. They sign in here with this password and see one screen: the ON:SITE website's pages, which they can edit and publish. Nothing of TTFC's: no people, tickets, money, content or settings. TTFC staff can still edit the ON:SITE pages.";
const VOLUNTEER_HINT = "Volunteers can use the app's staff sign-in and the TTFC Check-in desk app (Event day › Check-in has its link) for door check-in. They can't open this admin panel.";

const LEVELS = [
  { value: "staff", label: "Staff", help: "Everything except sales, revenue, promo codes and staff settings." },
  { value: "management", label: "Management", help: "Everything, including sales, revenue, promo codes and staff settings." },
];

/* Since the volunteer panel (Oct 23 2026) volunteers do open this panel: People, look-up only. The door check-in
   hint above keeps its first part; its old last sentence ("They can't open this admin panel.") gives way to this. */
const VOLUNTEER_PANEL_HINT = "They can also sign in here with a password to look people up (People only, read only: no contact details, money or codes).";
const volunteerHint = () => `${VOLUNTEER_HINT.replace(/\s*They can't open this admin panel\.\s*$/, "")} ${VOLUNTEER_PANEL_HINT}`;

function AddStaff({ onAdded }) {
  const toast = useToast();
  const blank = { email: "", name: "", password: "", role: "admin", staffRole: "staff" };
  const [f, setF] = useState(blank);
  const volunteer = f.role === "volunteer";
  const editor = f.role === "brand";
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(f.email.trim())) errs.email = "Enter a valid email address";
    if (f.password && f.password.length < 8) errs.password = "At least 8 characters";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const body = { email: f.email.trim().toLowerCase(), name: f.name.trim(), role: f.role };
      if (editor) body.brand = "onsite";
      else if (!volunteer) body.staffRole = f.staffRole;
      if (f.password) body.password = f.password;
      const r = await api.post("/console/staff", body);
      if (editor) {
        toast.success(r.created ? `${r.email} can now sign in and edit the ON:SITE pages (nothing else)` : `${r.email} is now an ON:SITE editor (ON:SITE pages only)`);
      } else if (volunteer) {
        toast.success(r.created ? `${r.email} can now look people up here and use the app's staff sign-in as a volunteer` : `${r.email} is now a volunteer`);
      } else {
        // Someone who was already staff keeps their level (the server's answer says which); only their password changes.
        const lvl = (r.staffRole || f.staffRole) === "management" ? "management" : "staff";
        toast.success(r.created ? `${r.email} can now sign in (${lvl} access)` : f.password ? `${r.email}: password updated (${lvl} access)` : `${r.email} has ${lvl} access`);
      }
      setF(blank);
      onAdded();
    } catch (err) {
      setErrors({ form: err.message });
      toast.error(err);
    } finally { setBusy(false); }
  };

  return (
    <Card as="form" onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold"><UserPlus className="h-4 w-4 text-ttfc-pink" aria-hidden="true" /> Add staff, a volunteer or an ON:SITE editor</h2>
        <p className="mt-1 text-xs leading-relaxed text-ttfc-muted">
          New people need a password (8+ characters) — share it with them privately. If the email already has an account, they're promoted and the password is optional. To reset a staff member's password, add them again with a new one: their access level stays as it is (change it in the list below).
        </p>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Type</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={f.role === t.value} onClick={() => setF((x) => ({ ...x, role: t.value }))}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${f.role === t.value ? "border-ttfc-pink bg-ttfc-pink/15 text-ttfc-contrast" : "border-ttfc-line text-ttfc-muted hover:text-ttfc-text"} ${focusRing}`}>
              {t.label}
            </button>
          ))}
        </div>
        {volunteer && <p className="mt-1.5 text-xs text-ttfc-dim">{volunteerHint()}</p>}
        {editor && <p className="mt-1.5 text-xs text-ttfc-dim">{BRAND_HINT}</p>}
      </fieldset>
      <Field label="Email" required error={errors.email}>
        {(id) => <Input id={id} type="email" autoComplete="off" value={f.email} onChange={set("email")} placeholder="name@company.com" />}
      </Field>
      <Field label="Name">{(id) => <Input id={id} value={f.name} onChange={set("name")} autoComplete="off" maxLength={80} />}</Field>
      <Field label="Password" error={errors.password} hint="Required for brand-new accounts.">
        {(id) => <PasswordInput id={id} value={f.password} onChange={set("password")} />}
      </Field>
      {!volunteer && !editor && <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-ttfc-text/90">Access level</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-2">
          {LEVELS.map((l) => (
            <button key={l.value} type="button" role="radio" aria-checked={f.staffRole === l.value} onClick={() => setF((x) => ({ ...x, staffRole: l.value }))}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${f.staffRole === l.value ? "border-ttfc-pink bg-ttfc-pink/15 text-ttfc-contrast" : "border-ttfc-line text-ttfc-muted hover:text-ttfc-text"} ${focusRing}`}>
              {l.label}{l.value === "staff" && <span className="ml-1 text-xs font-normal opacity-80">(default)</span>}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-ttfc-dim">{LEVELS.find((l) => l.value === f.staffRole)?.help}</p>
      </fieldset>}
      {errors.form && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{errors.form}</p>}
      <Button variant="primary" type="submit" icon={UserPlus} loading={busy} className="w-full">{editor ? "Add ON:SITE editor" : volunteer ? "Add volunteer" : "Give staff access"}</Button>
    </Card>
  );
}

export function ChangePassword() {
  const toast = useToast();
  const [f, setF] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (f.next.length < 8) errs.next = "At least 8 characters";
    if (f.next !== f.confirm) errs.confirm = "The two new passwords don't match";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.post("/console/me/password", { current: f.current, next: f.next });
      toast.success("Your password has been changed");
      setF({ current: "", next: "", confirm: "" });
    } catch (err) {
      setErrors({ form: err.message });
      toast.error(err);
    } finally { setBusy(false); }
  };
  return (
    <Card as="form" onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold"><KeyRound className="h-4 w-4 text-ttfc-orange" aria-hidden="true" /> Change my password</h2>
        <p className="mt-1 text-xs text-ttfc-muted">Signed in with Google and never set one? Leave “Current password” empty.</p>
      </div>
      <Field label="Current password">{(id) => <PasswordInput id={id} value={f.current} onChange={set("current")} autoComplete="current-password" />}</Field>
      <Field label="New password" error={errors.next} hint="At least 8 characters.">{(id) => <PasswordInput id={id} value={f.next} onChange={set("next")} />}</Field>
      <Field label="Confirm new password" error={errors.confirm}>{(id) => <PasswordInput id={id} value={f.confirm} onChange={set("confirm")} />}</Field>
      {errors.form && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{errors.form}</p>}
      <Button type="submit" icon={KeyRound} loading={busy} className="w-full">Update password</Button>
    </Card>
  );
}

export default function StaffAccounts() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi("/console/staff");
  const [removing, setRemoving] = useState(null);
  const [levelBusy, setLevelBusy] = useState("");

  const changeLevel = async (s, staffRole) => {
    setLevelBusy(s.id);
    try {
      await api.patch(`/console/staff/${s.id}`, { staffRole });
      setData((xs) => (xs || []).map((x) => (x.id === s.id ? { ...x, staffRole } : x)));
      toast.success(`${s.name} now has ${staffRole} access`);
    } catch (err) { toast.error(err); } finally { setLevelBusy(""); }
  };

  return (
    <>
      <PageHeader eyebrow="More › Settings" title="Staff accounts" description="People who can sign in to this panel. Management sees everything; staff can't see sales, revenue, promo codes or staff settings. Volunteers can sign in here to look people up (People only, read only: no contact details, money or codes) and use the app's staff sign-in for door check-in. An ON:SITE editor sees the ON:SITE website's pages and nothing else." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          {loading ? <LoadingState /> : error && !data ? <ErrorState error={error} onRetry={reload} /> : !data?.length ? (
            <EmptyState icon={UserCog} title="No staff found" />
          ) : (
            <TableWrap>
              <thead><tr><th>Person</th><th>Access</th><th>Sign-in</th><th>Last active</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.map((s) => (
                  <tr key={s.id} data-highlight={s.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ttfc-panel3 text-xs font-bold" aria-hidden="true">{initials(s.name, s.email)}</span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 font-semibold">{s.name}{s.isMe && <Badge tone="pink">You</Badge>}</p>
                          <p className="truncate font-mono text-xs text-ttfc-muted">{s.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      {s.role === "brand" ? (
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge tone="pink">{s.brandLabel || "Site"} editor</Badge>
                          <span className="text-xs text-ttfc-dim">{s.brandLabel || "Their site"}'s pages only</span>
                        </div>
                      ) : s.role === "volunteer" ? (
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge tone="purple">Volunteer</Badge>
                          <span className="text-xs text-ttfc-dim">People look-up + app check-in</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge tone={s.staffRole === "management" ? "orange" : "neutral"}>{s.staffRole === "management" ? "Management" : "Staff"}</Badge>
                          <Select value={s.staffRole === "management" ? "management" : "staff"} disabled={levelBusy === s.id || (s.isMe && s.staffRole === "management")}
                            onChange={(e) => changeLevel(s, e.target.value)} aria-label={`Access level for ${s.name}`} className="h-8 w-36 py-1 text-xs"
                            title={s.isMe ? "You can't remove your own management access" : undefined}>
                            {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                          </Select>
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Badge>{s.provider === "google" ? "Google" : s.provider === "linkedin" ? "LinkedIn" : "Email"}</Badge>
                        {s.hasPassword ? <Badge tone="good" icon={ShieldCheck}>Password set</Badge> : <Badge tone="warn">No password</Badge>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-ttfc-muted">{ago(s.lastActiveAt)}</td>
                    <td className="text-right">
                      <Button size="sm" variant="dangerOutline" icon={Trash2} disabled={s.isMe} title={s.isMe ? "You can't remove your own access" : undefined} onClick={() => setRemoving(s)}>
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
        <div className="space-y-6">
          <AddStaff onAdded={reload} />
          <ChangePassword />
        </div>
      </div>
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name || "this person"}'s ${removing?.role === "brand" ? "editor" : removing?.role === "volunteer" ? "volunteer" : "staff"} access?`}
        body={removing?.role === "brand"
          ? "Their account stays, but they can no longer sign in here or edit the ON:SITE pages. You can add them back any time."
          : removing?.role === "volunteer"
          ? "Their account stays, but they can no longer look people up in this panel, use the app's staff sign-in or check people in. You can add them back any time."
          : "Their account stays, but they can no longer sign in to the staff panel. You can add them back any time."}
        confirmLabel="Remove access"
        onConfirm={async () => {
          await api.del(`/console/staff/${removing.id}`);
          setData((xs) => (xs || []).filter((x) => x.id !== removing.id));
          toast.success(`${removing.name} is no longer ${removing.role === "brand" ? "an editor" : removing.role === "volunteer" ? "a volunteer" : "staff"}`);
        }}
      />
    </>
  );
}

