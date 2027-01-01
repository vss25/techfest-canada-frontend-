import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { LogOut } from "lucide-react";
import { SS_WORKSPACE } from "../nav";
import { focusRing } from "../ui";
import { initials } from "../format";
import { RoleBadge } from "./SSParts";
import { useSS } from "./ssContext";
import { SS_SITE } from "./ssFormat";
import { ssItemsFor } from "./ssRights";
import { SS_ROUTES } from "./ssScreens";

/* =========================================================
   The panel for a StartupStory editor (role "brand", brand
   "startupstory", Dec 29 2026): StartupStory's pages and nothing of
   TTFC's (no TTFC menu, search, events or alerts), like ON:SITE's
   editor panel (brand/BrandPanel.jsx). The menu shows what their
   StartupStory role (writer, editor, admin) can use; every other
   /admin address goes to the StartupStory overview. The server
   enforces it (requireSS on /console/ss, brand_forbidden elsewhere).
========================================================= */

const pathOf = (to) => `/admin/${to}`;

function Menu({ role, phone = false }) {
  const groups = SS_WORKSPACE.groups.map((g) => ({ ...g, items: ssItemsFor(g.items, role) })).filter((g) => g.items.length);
  const link = (it) => (
    <NavLink key={it.to} to={pathOf(it.to)} end={it.end}
      className={({ isActive }) => `flex h-[38px] shrink-0 items-center rounded-[9px] px-2.5 text-sm transition-colors ${isActive ? "bg-[#151035] font-semibold text-white" : "font-medium text-[#151035] hover:bg-[#F6F5FA]"} ${focusRing}`}>
      <span className="truncate">{it.menuLabel || it.label}</span>
    </NavLink>
  );
  if (phone) return <div role="navigation" aria-label="StartupStory pages" className="flex gap-1 overflow-x-auto border-b border-[#E3E0EE] bg-white px-3 py-2 lg:hidden">{groups.flatMap((g) => g.items).map(link)}</div>;
  return (
    <aside aria-label="StartupStory pages" className="sticky top-14 hidden h-[calc(100vh-56px)] w-[240px] shrink-0 flex-col gap-3.5 overflow-y-auto border-r border-[#E3E0EE] bg-white px-3.5 py-5 lg:flex">
      {groups.map((g, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          {g.title && <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8A86A0]">{g.title}</span>}
          {g.items.map(link)}
        </div>
      ))}
      <div className="flex-1" />
      <a href={SS_SITE} target="_blank" rel="noopener noreferrer" className="rounded-[9px] px-2.5 py-2 text-xs font-medium text-[#6B6688] hover:text-[#151035]">Open startupstory.ca ↗</a>
    </aside>
  );
}

export default function SSBrandPanel({ me, onSignOut }) {
  const ss = useSS();
  return (
    <div className="ttfc-admin min-h-screen">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-ttfc-purple focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-[#151035] text-white">
        <div className="flex h-14 w-full items-center gap-3 px-4 sm:px-6">
          <span className="text-sm font-bold tracking-tight">StartupStory <span className="font-normal opacity-70">editor panel</span></span>
          {ss.role && <RoleBadge role={ss.role} />}
          <span className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#151035]" title={me?.email || undefined} aria-hidden="true">{initials(me?.name, me?.email)}</span>
          <span className="hidden max-w-[220px] truncate text-xs opacity-80 md:inline">{me?.email}</span>
          <button type="button" onClick={onSignOut} className={`inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[.14] px-3 text-xs font-semibold ${focusRing}`}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>
      {ss.role && <Menu role={ss.role} phone />}
      <div className="flex">
        {ss.role && <Menu role={ss.role} />}
        <main id="admin-main" className="mx-auto w-full min-w-0 max-w-[1400px] px-4 pb-16 pt-4 sm:px-6 lg:px-7 lg:pt-6" tabIndex={-1}>
          <Routes>
            {SS_ROUTES.map((r) => { const Screen = r[1]; return <Route key={r[0]} path={r[0]} element={<Screen />} />; })}
            <Route path="*" element={<Navigate to="/admin/ss" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
