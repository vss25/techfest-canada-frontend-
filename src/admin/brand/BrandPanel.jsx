import { Navigate, Route, Routes } from "react-router-dom";
import { LogOut } from "lucide-react";
import { BRAND_HOME, brandLabel } from "../access";
import { focusRing } from "../ui";
import { initials } from "../format";
import OnsitePages from "../cms/OnsitePages";

/* =========================================================
   The panel for a sister site's editor (role "brand", Dec 15 2026).
   The owner: "I want to limit access of the ON:SITE person to TTFC
   admin. They shouldn't be able to see anything."

   Not the staff shell: no menu, no search, no event switcher, no
   alerts, no "View site". One screen, that site's pages, and Sign
   out. Every other /admin address goes to it. The server enforces
   it (403 brand_forbidden on every staff route); this only keeps
   the panel from showing or asking for anything else.
========================================================= */
export default function BrandPanel({ me, onSignOut }) {
  const label = brandLabel(me);
  return (
    <div className="ttfc-admin min-h-screen">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-ttfc-purple focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-[#151035] text-white">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-7">
          <span className="text-sm font-bold tracking-tight">{label} <span className="font-normal opacity-70">× The Tech Festival</span></span>
          <span className="hidden text-xs font-semibold opacity-75 sm:inline">Website editor</span>
          <span className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#151035]" title={me?.email || undefined} aria-hidden="true">{initials(me?.name, me?.email)}</span>
          <span className="hidden max-w-[220px] truncate text-xs opacity-80 md:inline">{me?.email}</span>
          <button type="button" onClick={onSignOut} className={`inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[.14] px-3 text-xs font-semibold ${focusRing}`}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>
      <main id="admin-main" className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-4 sm:px-6 lg:px-7 lg:pt-6" tabIndex={-1}>
        <Routes>
          <Route path="content/onsite/:slug?" element={<OnsitePages editor />} />
          <Route path="*" element={<Navigate to={BRAND_HOME} replace />} />
        </Routes>
      </main>
    </div>
  );
}
