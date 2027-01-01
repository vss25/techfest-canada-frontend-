import { Link, useLocation } from "react-router-dom";
import { leaveOnsitePage } from "./cms/onsiteSite";
import { siteOf } from "./siteOf";

/* The site switcher (Dec 29 2026): the panel runs three websites. TTFC (thetechfestival.com, everything else in the
   panel), ON:SITE (meetonsite.com, Website › ON:SITE pages) and StartupStory (startupstory.ca, /admin/ss). Picking one
   opens its first page; the one you are in is marked. Staff only (sister-site editors have their own panel). */
const SITES = [
  { key: "ttfc", label: "TTFC", to: "/admin", title: "The Tech Festival Canada" },
  { key: "onsite", label: "ON:SITE", to: "/admin/content/onsite", title: "ON:SITE × The Tech Festival (meetonsite.com)" },
  { key: "startupstory", label: "StartupStory", to: "/admin/ss", title: "StartupStory (startupstory.ca)" },
];

export default function SiteSwitcher({ className = "", dark = false }) {
  const { pathname } = useLocation();
  const here = siteOf(pathname);
  const go = (e) => { if (here === "onsite" && !leaveOnsitePage()) e.preventDefault(); };
  return (
    <div role="group" aria-label="Website" className={`inline-flex shrink-0 items-center gap-0.5 rounded-[10px] p-0.5 ${dark ? "bg-white/[.12]" : "border border-[#E3E0EE] bg-[#F6F5FA]"} ${className}`}>
      {SITES.map((s) => {
        const on = s.key === here;
        return (
          <Link key={s.key} to={s.to} onClick={go} title={s.title} aria-current={on ? "page" : undefined}
            className={`rounded-[8px] px-2.5 py-1 text-[12px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#D6308C] ${
              on ? (dark ? "bg-white text-[#151035]" : "bg-white text-[#151035] shadow-sm") : (dark ? "text-white/80 hover:text-white" : "text-[#6B6688] hover:text-[#151035]")}`}>
            {s.label}
          </Link>
        );
      })}
    </div>
  );
}
