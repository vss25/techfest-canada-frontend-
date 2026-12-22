import { priceAfterLine } from "../../lib/priceAfter";
import { POWER_PASS_PATH, splitPowerPass } from "../../lib/powerPassLink";
import GalleryPage from "./GalleryPage";
import React from "react";
import { AboutTeam, AppQr, ExhibitSoon, InvitedSection, Newsroom, AgendaPage, CardMedia, Countdown, DayGlance, KeyDates, LastYear, OnStage, Pillars, SoonSections, PageHero, PartnersStrip, Passes, SpeakerPage, ContactDone, HeroEndLogo } from "./NewLook";
import { CITY_EVENT, EMAIL_RE, EVENT_PAGES, PAGE_PATH, cityPath, post, countdownTarget, eventPagePath, fieldsNear, scrollToSection, sendForm } from "./liveShared";
import { speakerSlug } from "../../seo/slug";
import { sessionCardMedia } from "../../lib/sessionMedia";
import { eventOver } from "../../lib/sessionApply";
import { urlFor } from "../../utils/sanity";
import HeroBackgroundVideo from "../../components/HeroBackgroundVideo";
import HighlightVideo from "./HighlightVideo";
import TicketsSoon from "./TicketsSoon";
import PartnerContact from "./PartnerContact";
import { homeEyebrow } from "../../lib/homeLayout";
import { SPK_MIN } from "./speakerGrid";
import { heroStillOnly } from "../../lib/siteFiles";
import { EventBar, PartnerForm, TopBar } from "./SiteBars";
import ItineraryBar, { ITINERARY_PATH, ROI_PATH, ToolsBand } from "./ItineraryBar";
import { INVITED_NOTE, VANCOUVER_2027_INVITED } from "../../data/invitedVancouver2027";
import { MONTREAL_INVITED_NOTE, MONTREAL_2027_INVITED } from "../../data/invitedMontreal2027";
import { PRESS } from "../../data/press";

/* Fills the boards' new-look slots (tools/newlook_patch2.py) with live data. Shared by the desktop and phone
   layouts: LiveSite.jsx and LivePhone.jsx call it at the end of renderVals().
     self      the board component (state, props)
     openTix   opens the ticket drawer (desktop) or sheet (phone); phone: the phone layout (its section ids)
   Slots it sets: heroCtas, homeNext, homeSpeakers, homeLastYear, homePartners, dayGlance, evOnStage, passes,
   spkHero, isAgenda / agendaPage, isSpeaker / speakerPage, awDates, nav, navSpeakers. A slot left unset keeps the
   board's own section (e.g. "Speakers coming soon" while an event has no speakers). */

const PHOTOS = [
  { src: "/ft-conference.jpg", alt: "The main stage at The Tech Festival Canada 2026" },
  { src: "/ft-expo.jpg", alt: "The expo and networking floor" },
  { src: "/ft-gala.jpg", alt: "Gala dinner and networking reception" },
  { src: "/ft-panel.webp", alt: "A panel discussion" },
  { src: "/ft-breakfast.jpg", alt: "CxO breakfast with senior leaders" },
];
const AWARD_DATES = [
  { t: "Nominations open", d: "Spring 2027 · Next", now: true },
  { t: "Jury review", d: "After nominations close" },
  { t: "Awards Night", d: "Oct 21–22, 2027 · Toronto" },
];

/* A see-through 1×1 picture: the banner's <img> with nothing to show yet. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const AGENDA_IDS = ["van", "mtl", "cgy", "tob", "ott", "tor"];
const AGENDA_NAMES = { van: "Vancouver", mtl: "Montreal", cgy: "Calgary", tob: "Toronto City Briefing", ott: "Ottawa", tor: "The Flagship Event - Toronto" };


/* Header 1's cities (Website review, Nov 30 2026): each shows its month under its name, so the two Toronto events
   read as two ("Toronto · Jun" and the Flagship · Nov), in this order: Toronto's June briefing before Calgary's. */
/* TTFC 2026's highlight reel (Nov 30 2026): "TFC Highlight_2.mp4", 2:30, compressed for the web and kept in Sanity. */
const HIGHLIGHTS_2026 = {
  src: "https://cdn.sanity.io/files/021qtoci/production/bd9cdf6c1dc41b6d7277061eda912f5a022e52e9.mp4",
  poster: "https://cdn.sanity.io/images/021qtoci/production/35b6532c088d403e3a9c04c743a419fbf96a6905-1599x900.jpg?w=1280&auto=format",
  title: "TTFC 2026 highlights · Toronto, October 26–27, 2026",
};

/* The home page's third row of past speakers (Nov 30 2026, the owner), by the start of their names as in Admin › Speakers. */
const HOME_ROW3 = ["david merriby", "kulbir", "lisa lambert", "thiru", "joe greenwood"];

const CITY_ORDER = ["van", "mtl", "tob", "cgy", "ott"];
const monthOf = (when) => {
  const m = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/i.exec(String(when || ""));
  return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : "";
};

export const speakerPath = (name) => `/speakers/${speakerSlug(name)}`;

/** "Wednesday" for "2027-02-24" (the date as written, no time zone shift); "" when it isn't a full date. */
function weekdayOf(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ""));
  if (!m) return "";
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

/* The Contact page's four inboxes. `form` is the backend form the message is filed under. */
const CONTACT_TOPICS = {
  general: { label: "General", inbox: "enquire@thetechfestival.com", form: "inquiry" },
  sales: { label: "Sponsorship and exhibiting", inbox: "sales@thetechfestival.com", form: "partnership" },
  media: { label: "Media", inbox: "marcom@thetechfestival.com", form: "inquiry" },   // backend sends Media to marcom@ too
  tickets: { label: "Tickets", inbox: "enquire@thetechfestival.com", form: "inquiry" },
};

/** The agenda's heading (Dec 2 2026, agenda.jpg): "Vancouver 2027", the date pill and the local time zone. */
const CITY_TZ = { van: "PT", cgy: "MT", mtl: "ET", tob: "ET", ott: "ET", tor: "ET" };
function agendaHead(city, c) {
  const yr = (CITY_EVENT[city] && CITY_EVENT[city].year) || "";
  return { eyebrow: [c && c.name, yr].filter(Boolean).join(" "), date: (c && c.date) || "", tz: CITY_TZ[city] || "" };
}

export function applyNewLook(v, self, opts) {
  const { phone } = opts;
  let { openTix } = opts;
  const p = self.props;
  const s = self.state;
  // The boards' FAQ promised "5 or more get 10% off"; the checkout gives no such discount (Dec 3 2026).
  if (Array.isArray(v.faqs)) {
    v.faqs = v.faqs.map((f) => (f && typeof f.a === "string" && /10% off/.test(f.a)
      ? { ...f, a: "Yes. Add as many as you need, and each attendee gets their own named ticket." } : f));
  }
  // Nov 27 2026 (the owner: "there is an image that loads... before the actual image is loaded. I don't want the
  // backup image to load"). Until the event's own record has arrived, the banner has no picture at all (the
  // design's stand-in photo used to show for a moment, then swap). heroWait comes from the route (LiveSite.jsx).
  if (p.heroWait && v.c) v.c = { ...v.c, img: BLANK };
  const c = v.c || {};
  const city = s.city || "van";
  // A city combo's "the Power Pass" opens the Flagship Event's ticket panel (Dec 6 2026; the route opens it).
  const toPower = (e) => { if (e && e.preventDefault) e.preventDefault(); p.navigate(POWER_PASS_PATH); };
  const withPower = (x, isPass) => {
    const parts = isPass ? splitPowerPass(x) : null;
    return parts ? <>{parts[0]}<a href={POWER_PASS_PATH} className="nl-plink" onClick={toPower}>{parts[1]}</a>{parts[2]}</> : x;
  };
  const go = (path) => (e) => { if (e && e.preventDefault) e.preventDefault(); p.navigate(path); };
  const goEvent = (v.goCity && v.goCity[city]) || v.goEvent;
  // Speakers belong to an event (the owner, Nov 27 2026: "All speakers should be tagged to a specific event").
  // "See all speakers" and a speaker page's way back go to last year's speakers on the Toronto 2026 page.
  const PAST = "/highlights/2026";
  const goAllSpeakers = (e) => { if (e && e.preventDefault) e.preventDefault(); p.navigate(`${PAST}#speakers`); scrollToSection("speakers"); };
  const goAgenda = go(cityPath(city) + "/agenda");
  const types = p.data && p.data.types;
  const onSale = !p.ticketsSoon && !!(types && types.length);
  // Nov 26 2026 (the owner: the home page showed the Flagship but Agenda opened Vancouver's). On the
  // home page, Agenda and Speakers open the pages of the event the home page is showing, on both layouts.
  if (s.screen === "home") {
    // Same day, later (the owner: Agenda from Home "shows coming soon even though Vancouver has agenda"): when the
    // home page's event has no agenda yet, Agenda opens the next event in the season that has one.
    const ags = p.homeAgendas || {};
    const agCity = (ags[city] || []).length ? city : AGENDA_IDS.find((id) => (ags[id] || []).length) || city;
    const goHomeAgenda = go(cityPath(agCity) + "/agenda");
    v.goAgenda = goHomeAgenda;
    v.goSpeakers = go(cityPath(city) + "/speakers");
    if (v.goSec && typeof v.goSec === "object") v.goSec = { ...v.goSec, agenda: goHomeAgenda };
    if (v.sec && typeof v.sec === "object" && typeof v.sec.agenda === "function") v.sec = { ...v.sec, agenda: goHomeAgenda };
    // The phone's section links (v.secs) jump to the home event's own page; with no agenda there, Agenda follows the rule above.
    if (agCity !== city && Array.isArray(v.secs)) v.secs = v.secs.map((x) => (x && x.label === "Agenda" ? { ...x, go: goHomeAgenda } : x));
  }
  // The ticket panel (the owner, Nov 26 2026: "it doesn't have any way to enter my details"). It opened on 0
  // tickets with a greyed button and nothing saying to press + first. An event with one ticket type now opens
  // with 1 chosen; with several types the button and the hint say what to do. Both layouts.
  // Tickets not on sale yet (Nov 30 2026): the drawer / sheet shows TicketsSoon (a doodle, then name + email to be
  // told when tickets open) instead of empty steps, an empty list and "$NaN" totals.
  if (p.ticketsSoon) {
    const evName = c.title || c.name || "this event";
    v.tixSoon = <TicketsSoon key={evName} event={evName} when={c.date || ""} cityId={city}
      onSend={({ name, email, events }) => self.run("Saving", () => post("/stay-updated", { name, email, events, interests: ["delegate"], source: "website", consent: true, _hp: "" }), "")} />;
    if (phone) v.steps = [];
  }
  const openKey = phone ? "openSheet" : "openDrawer";
  if (typeof v[openKey] === "function" && types && types.length === 1) {
    const open0 = v[openKey];
    const open1 = (e) => { const q = self.state.q || []; if (!q.some((n) => n > 0)) self.setState({ q: [1, ...q.slice(1)] }); return open0(e); };
    v[openKey] = open1; openTix = open1;
  }
  if (!(s.q || []).some((n) => n > 0)) {
    v.tixCta = "Add a ticket to continue";
    if (phone) { if (v.step1) v.primaryLabel = v.tixCta; if (v.hint) v.hint = `Press + to add a ticket. ${v.hint}`; }
    else if (v.discountHint) v.discountHint = `Press + to add a ticket. ${v.discountHint}`;
  }
  // A session's picture, GIF or video (Admin › Agenda › "On the session's card"): on the home page's Agenda
  // highlights cards (the boards call v.cardMedia) and beside each row of the agenda lists.
  const mediaOf = (r) => sessionCardMedia(r && r.image && r.image.asset ? urlFor(r.image).width(900).height(506).fit("crop").auto("format").url() : "", r && r.mediaUrl);
  v.cardMedia = (r) => <CardMedia media={mediaOf(r)} title={r && r.title} />;
  const rows = ((p.data && p.data.sessionsData) || v.sessions || []).map((r) => ({ ...r, media: mediaOf(r) }));
  const hasAgenda = rows.some((r) => r && r.time);
  // Roundtables and case studies take applications until the event is over (Dec 18 2026); SessionApply.jsx.
  const applyFor = (c) => (c && !eventOver(c.startDate, c.endDate)
    ? { eventId: (rows.find((r) => r && r.eventId) || {}).eventId || "", eventName: [c.title || c.name, c.date].filter(Boolean).join(" · ") } : null);
  const withOpen = (list) => list.map((x) => ({ ...x, open: go(speakerPath(x.name)) }));

  // Speakers and partners: the event's own, else the stand-ins (another event's, labelled).
  const si = p.standIns || {};
  // Same rule as the event page's Speakers section (speakerGrid.jsx): an event's own speakers show once at least
  // three are confirmed; until then the stand-ins (so one early or test record never shows alone).
  const own = p.evSpeakers && p.evSpeakers.length >= SPK_MIN ? p.evSpeakers : null;
  const spk = own || (si.speakers && si.speakers.length ? si.speakers : null);
  const ptn = p.evPartners && p.evPartners.length
    ? p.evPartners.map((x) => ({ title: x.name, logo: x.logo }))
    : (si.partners || []).map((x) => ({ title: x.title || "", logo: x.name }));

  // The event menu (the pill in the header): Home, then City Briefings with the five cities under it, then the
  // Flagship (Nov 25 2026, the owner; first called Flagship Event). The boards list the six events in season order, Toronto's last.
  const group = (list, labelKey) => {
    if (!Array.isArray(list) || list.length < 6 || list.some((x) => x.head)) return list;
    const plain = list.map((x) => ({ ...x, [labelKey]: String(x[labelKey]).split(" · ")[0], ...(s.screen === "home" ? { bg: "transparent", weight: 400, ...(x.tag ? { tag: String(x.tag).split(" · ")[0] } : {}) } : {}) }));
    return [{ head: true, [labelKey]: "City Briefings" }, ...plain.slice(0, 5), { head: true, [labelKey]: "Flagship" }, ...plain.slice(5)];
  };
  if (v.menuItems) v.menuItems = group(v.menuItems, "label");
  if (v.cities) v.cities = group(v.cities, "label");
  // The phone's menu puts the cities two to a row (Dec 3 2026), so the tag is the month alone; the highlighted
  // row already says which event you're on ("Mar · You're here" wrapped onto three lines).
  if (v.cities) v.cities = v.cities.map((x) => (x && x.tag ? { ...x, tag: String(x.tag).split(" · ")[0] } : x));
  // The pill reads "Home" on the home page.
  if (s.screen === "home") { if (v.pillLabel !== undefined) v.pillLabel = "Home"; if (v.pill !== undefined) v.pill = "Home"; }

  // Header: the current page is underlined (pink); Speakers opens the Speakers page.
  const isGallery = !!(p.route && p.route.gallery);
  // Toronto 2026's gallery belongs to the Toronto 2026 page: same header (Dec 6 2026).
  const pastLike = s.screen === "past" || (isGallery && !!p.route.past);
  v.nav = { ...(v.nav || {}), agenda: s.screen === "agenda" && !isGallery ? "on" : (v.nav && v.nav.agenda) || "",
    speakers: s.screen === "speakers" || s.screen === "speaker" ? "on" : (v.nav && v.nav.speakers) || "",
    awards: s.screen === "awards" ? "on" : "", partners: s.screen === "partners" ? "on" : (v.nav && v.nav.partners) || "" };
  v.navSpeakers = goAllSpeakers;

  // The two headers (Nov 27 2026, the owner: "Header 1 - City Briefings (along with Cities) and Flagship Event.
  // Header 2 - Agenda, Speakers, Partners, More for each city... awards for flagship. Home Page should only have
  // header 1"). Header 1 is TopBar on every page. Header 2 is the board's own header row on a computer (its logo,
  // event menu, Log in and Tickets are hidden by .nl-head2) and EventBar on a phone; neither shows on Home.
  const isHome = s.screen === "home";
  const sendPartner = (from) => (f, interests) => self.run("Sending your details",
    () => sendForm("partnership", f, { interests: interests.join(", "), event: from, wants: "partnership packages" }), "Thanks. We'll send the partnership packages to your inbox");
  const ctx = s.screen === "awards" ? "tor" : city;            // the event header 2 belongs to
  const stops = (p.season || []).filter((x) => x.id !== "past");
  const eventScreen = ["event", "agenda", "speakers", "speaker"].includes(s.screen);
  // Header 2 belongs to an event (the owner, Nov 27 2026, of About: "why does [it] have these secondary navigation
  // bar items?"). It shows on an event's page and its own pages (Venue, FAQs, …), Awards and Toronto 2026; the
  // site's own pages (Home, About, Newsroom, Contact, the app) have header 1 only, and no Tickets button.
  const eventPage = s.screen === "page" && EVENT_PAGES.includes(s.page);
  const siteLevel = !(eventScreen || eventPage || s.screen === "awards" || pastLike);
  // The event the pages under More open for: this page's event, or the next one from a site-level page.
  const nextId = ((p.season || []).find((x) => x.state === "next") || {}).id || "van";
  const moreCity = siteLevel || pastLike ? nextId : ctx;
  if (v.openPage && typeof v.openPage === "object") {
    const pages = { ...v.openPage };
    EVENT_PAGES.forEach((k) => { pages[k] = go(eventPagePath(moreCity, k)); });
    v.openPage = pages;
  }
  // Real addresses on the site's links (Website review feedback, Nov 30 2026: "Every link has href='#'"), so a
  // link can be opened in a new tab, copied, and followed by search engines. A click still moves inside the site
  // (the link's own onClick); Ctrl/⌘/Shift-click opens the address (useNewLookEffects.js). Keyed by the link's
  // onClick as the boards write it; anything else keeps "#".
  const PATHS = {
    "v.goHome": "/", "v.goAwards": "/awards", "v.goPast": PAST,
  };
  Object.keys(CITY_EVENT).forEach((id) => { PATHS[`v.goCity.${id}`] = cityPath(id); });
  Object.keys(PAGE_PATH).forEach((k) => { PATHS[`v.openPage.${k}`] = EVENT_PAGES.includes(k) ? eventPagePath(moreCity, k) : PAGE_PATH[k]; });
  v.href = (key) => PATHS[key] || "#";
  // One page per event (the owner, Nov 27 2026: "agenda, speakers, partners, should be specific to the event and
  // there will be URL appended to that section"): header 2's links scroll to that section of the event's page and
  // put it in the address (/vancouver/2027/briefing#agenda), from any page.
  const toSec = (name) => (e) => {
    if (e && e.preventDefault) e.preventDefault();
    // On the Toronto 2026 page (and from Home, which shows last year's speakers and partners) the links are that
    // event's: its agenda, speakers and partners are all on its page.
    const past = pastLike || isHome;
    const path = `${past ? PAST : cityPath(ctx)}#${name}`;
    const here = past ? pastLike : s.screen === "event" && city === ctx;
    if (here && typeof window !== "undefined") window.history.replaceState(window.history.state, "", path);
    else p.navigate(path);
    scrollToSection(name);
  };
  // Every Speakers, Partners and Agenda link on the site (footer, menus, "All partners") follows the same rule:
  // there is no site-wide list any more.
  v.goSpeakers = toSec("speakers");
  v.goPartners = toSec("partners");
  v.goPartnersAll = toSec("partners");
  if (!isHome) v.goAgenda = toSec("agenda");
  if (!isHome) {
    if (v.sec && typeof v.sec === "object") v.sec = { ...v.sec, agenda: toSec("agenda") };
    v.navSpeakers = toSec("speakers");
    v.navPartners = toSec("partners");
    v.nav = { ...v.nav, agenda: "", speakers: "", partners: "" };
  }
  // The TTFC links (About us, Newsroom, Contact, Get the app) belong to the whole site, so they sit in header 1
  // and leave the event's More menu.
  v.ttfcTop = true;
  // Log in is hidden (the owner, Nov 27 2026: "Hide the login option, till the entire login flow is complete and
  // can work fully based on the approved design"). The header and the phone's menu no longer offer it.
  v.noLogin = true;
  // The phone footer's "Take part" and "About us" both opened the menu at its top (the owner, Dec 3 2026: "When I
  // click on take part, this shows up... What's this for?"). Take part now opens the menu at its Take part links,
  // and About us opens the About page (the menu no longer lists it, see ttfcTop above).
  const openMenuTop = v.openMenu;
  if (openMenuTop) {
    v.openMenu = (e) => {
      const a = e && e.currentTarget;
      const inFoot = !!(a && a.closest && a.closest("footer"));
      const at = inFoot ? Array.prototype.indexOf.call(a.parentNode.children, a) : -1;
      if (at === 3 && v.openPage && v.openPage.about) return v.openPage.about(e);
      openMenuTop(e);
      const menu = a && a.closest && a.closest(".ap-root") ? a.closest(".ap-root").querySelector(".m-menu") : null;
      if (!menu) return undefined;
      const head = at === 2 ? menu.querySelectorAll(':scope > div:last-child > span:not([style*="letter-spacing"])')[2] : null;
      menu.scrollTop = head ? Math.max(0, head.offsetTop - 64) : 0;
      return undefined;
    };
  }
  const pages = v.openPage || {};
  // Website review (Nov 30 2026): no "Past events" here (redundant: the post-show report does that job).
  // Dec 22 2026: the site's two tools lead the menu ("plan my day" and the ROI calculator, ToolPages.jsx).
  const toTool = (path) => () => { p.navigate(path); if (typeof window !== "undefined") window.scrollTo(0, 0); };
  const ttfc = [["Plan my day", toTool(ITINERARY_PATH)], ["ROI calculator", toTool(ROI_PATH)], ["About us", pages.about], ["Newsroom", pages.news], ["Contact", pages.contact], ["Get the app", pages.app]].filter((x) => x[1]).map(([label, go]) => ({ label, go }));
  // Vancouver's partners section (Website review, Nov 30 2026): until it has partners of its own, "Who's invited"
  // with the organizations from its prospectus, labelled Vancouver 2027 (not Toronto 2026's logos).
  // Dec 1 2026: the list is edited in Admin › Event pages (Who's invited); Vancouver's built-in one until it's saved there.
  // Dec 9 2026: Montréal has its own built-in list too, from its prospectus.
  const builtIn = city === "van" ? [VANCOUVER_2027_INVITED, INVITED_NOTE] : city === "mtl" ? [MONTREAL_2027_INVITED, MONTREAL_INVITED_NOTE] : null;
  const invited = c.invited || (builtIn && builtIn[0]);
  if (invited && invited.length && !(p.evPartners && p.evPartners.length) && (eventScreen || s.screen === "event")) {
    const yr = (CITY_EVENT[city] && CITY_EVENT[city].year) || "";
    v.evInvited = <InvitedSection groups={invited} note={c.invited ? c.invitedNote : builtIn[1]} label={`${c.name || ""} ${yr}`.trim()} />;
    v.evInvitedTitle = "Who's invited";
  }
  // The Newsroom: the real press releases (data/press.js) instead of the board's sample headlines.
  // Dec 1 2026: edited in Admin › Content › Newsroom; the built-in list until something is saved there.
  if (v.pg && v.pg.news) v.newsroom = p.pressItems === null ? <ul className="nx-press" aria-busy="true" /> : <Newsroom items={p.pressItems && p.pressItems.length ? p.pressItems : PRESS} />;
  // The same form at the foot of the other pages that had none: the other events' pages (Vancouver's has its own),
  // the Toronto 2026 page, About, the Newsroom and Awards. Contact and the Exhibit / Sponsor / Speak… pages keep
  // their own forms.
  {
    const evPage = (s.screen === "event" || s.screen === "agenda") && city !== "van";
    const sitePage = pastLike || s.screen === "awards" || (s.screen === "page" && ["about", "news"].includes(s.page));
    if (evPage) v.partnerBlock = city === "tor"
      ? <PartnerContact v={v} phone={phone} place="the Flagship Event" at />
      : <PartnerContact v={v} phone={phone} place={c.name || "TTFC 2027"} />;
    else if (sitePage) v.partnerBlock = <PartnerContact v={v} phone={phone} place="TTFC 2027" at />;
  }
  // The About page's team, from the TTFC speaker records (LiveSite.jsx useTeam).
  if (v.pg && v.pg.about) v.aboutTeam = <AboutTeam people={p.team} />;
  v.topBar = (
    <TopBar phone={phone} ttfc={ttfc} isHome={siteLevel} goHome={v.goHome} here={siteLevel || pastLike ? null : ctx}
      cities={stops.filter((x) => x.id !== "tor").map((x) => ({ id: x.id, name: x.name, short: String(x.name).replace(/ Briefing$/, ""), when: String(x.when || "").replace(" · Next", ""), month: monthOf(x.when), href: cityPath(x.id), go: v.goCity && v.goCity[x.id] }))
        .sort((a, b) => CITY_ORDER.indexOf(a.id) - CITY_ORDER.indexOf(b.id))}
      flagship={{ id: "tor", href: cityPath("tor"), month: monthOf((stops.find((x) => x.id === "tor") || {}).when), go: v.goCity && v.goCity.tor }}
      login={null} account={null}
      onTickets={siteLevel ? null : v.openDrawer} />
  );
  v.head2Cls = `nl-head2${siteLevel ? " nl-head2-off" : ""}`;
  v.noAwards = ctx !== "tor";
  // The owner, Nov 27 2026: header 2 names a City Briefing the way its banner does, "The City Briefing - Vancouver".
  const evName = ctx === "tor" ? "The Flagship Event - Toronto" : c.name ? `The City Briefing - ${c.name}` : c.title;
  const head2Name = pastLike ? "Toronto 2026 · Flagship" : s.screen === "awards" ? "The Flagship Event - Toronto" : (eventScreen || eventPage) ? evName : "";
  v.head2Label = head2Name ? <span className="nl-head2-name">{head2Name}</span> : null;
  if (phone) {
    v.eventBar = siteLevel ? null : (
      <EventBar label={head2Name} onMore={v.openMenu}
        links={[
          { label: "Agenda", go: toSec("agenda") },
          { label: "Speakers", go: toSec("speakers") },
          ...(ctx === "tor" ? [{ label: "Awards", go: go("/awards"), on: s.screen === "awards" }] : []),
          { label: "Partners", go: toSec("partners") },
        ]} />
    );
  }

  // The app page (Dec 1 2026, the owner: "No app screenshot", then "a better photo of the app"): the board's placeholder
  // becomes three phones from the app's demo mode (My QR, Schedule with Toronto 2026's agenda, Network) and, on computers, a QR code that sends a phone to its own store (/get-app).
  if (v.pg && v.pg.app) {
    v.appShot = <img className="nx-app-shot" src="/approved/app-phones.webp" alt="The TTFC app on three phones: your QR code for the door, the day's schedule, and people picked for you to meet" width={1340} height={1120} loading="lazy" decoding="async" />;
    v.appQr = <AppQr />;
  }

  // Home (Nov 27 2026, the owner's list): the banner's video with Meet | Build | Scale and nothing else, the
  // timeline, In good company (last year's partners), the 5 × 5, past speakers, the partnership form, Last year
  // in numbers. "Decouple Home page linkage to any event page": no event's title, tickets or agenda on it.
  if (isHome) {
    // Website review (Nov 30 2026): Last year in numbers goes up, right after the timeline, before In good company.
    // Dec 1 2026, the owner: the season timeline comes off the home page (it stays on every other page).
    // Dec 1 2026 (the owner: "edit everything on the current website from the admin panel"): the sections, their
    // order and which are shown come from Admin › Content › Home page (src/lib/homeLayout.js has the defaults: this order).
    v.homeOrder = Array.isArray(p.homeOrder) && p.homeOrder.length ? p.homeOrder : ["highlights", "partners", "next", "speakers", "form"];
    v.heroCtas = <></>;
    // The tagline is the page's heading now that the banner has no other text.
    // Dec 6 2026, the owner: the TTFC logo appears above it once the hero video ends (desktop and large screens).
    v.heroTag = <><HeroEndLogo /><h1 className="nx-tagline" aria-label="Meet, Build, Scale"><span>Meet</span><i aria-hidden="true" /><span>Build</span><i aria-hidden="true" /><span>Scale</span></h1></>;
    // Dec 22 2026: "plan my day" sits under the five pillars (its matcher works by pillar, src/lib/itinerary.js).
    v.homeNext = <><Pillars /><section className="nx-s nx-plan-sec"><div className="nx-wrap"><ItineraryBar /></div></section></>;
    // Past speakers: last year's (Toronto 2026). Website review (Nov 30 2026): smaller and more of them,
    // ten in two rows of five (phones: two across), so the featured names such as Evan Solomon all show.
    // Nov 30 2026, the owner: a third row with David Merriby, Kulbir "Colin" Singh Dhillon, Lisa Lambert, Thiru
    // Venkatachalam and Joe Greenwood; and no Keynote / Panel / Speaker label on these cards, they're all past speakers.
    const allPast = (p.past2026 && p.past2026.speakers) || [];
    const first = allPast.slice(0, 10);
    const third = HOME_ROW3.map((n) => allPast.find((x) => x.name && x.name.replace(/\s+/g, " ").trim().toLowerCase().startsWith(n)))
      .filter((x) => x && !first.includes(x));
    // The speakers picked in Admin › Content › Home page, in that order, else these.
    const picked = (p.homeSpeakers || []).filter((x) => x && x.name);
    const pastSpk = (picked.length ? picked : [...first, ...third]).map((x) => ({ ...x, kind: "" }));
    const stage = pastSpk.length ? pastSpk : (spk || []).slice(0, 10);
    v.homeSpeakers = stage.length ? <OnStage alt five label="Toronto 2026" title="Past speakers" speakers={withOpen(stage)} onAll={goAllSpeakers} /> : null;
    // The home page's own picture or video (Admin › Content › Home page).
    const own = p.homeOwn || {};
    if (own.img) {
      const base = v.homeHero || { img: c.img, alt: "The Tech Festival Canada", eyebrow: "", title: "", blurb: "", credit: c.credit, posD: c.posD || "center", pos: c.pos || c.posD || "center" };
      v.homeHero = { ...base, img: own.img, credit: "", posD: "center", pos: "center" };
    }
    if (own.video) { v.heroVideo = <HeroBackgroundVideo key={own.video + (own.videoMobile || "")} src={own.video} mobileSrc={own.videoMobile} position="center bottom" anyDevice holdEnd />; v.hideCredit = true; }
    else if (own.img) v.heroVideo = null;   // its own picture, no video of its own: the picture shows, not the event's video
    else if (React.isValidElement(v.heroVideo)) v.heroVideo = React.cloneElement(v.heroVideo, { holdEnd: true });   // the event's video: ends on the logo too
    // The pictures chosen in Admin › Home page (and how many of them), else the built-in five.
    const hl = (p.homeOwn && p.homeOwn.photos) || [];
    const hlCount = p.homeOwn && Number.isFinite(p.homeOwn.photoCount) ? p.homeOwn.photoCount : 5;
    v.homeLastYear = <LastYear photos={hl.length ? hl.slice(0, hlCount) : PHOTOS} more={hl.length > hlCount ? hl.length - hlCount : 0} onGallery={v.goPast} />;
    // In good company: last year's partners (the owner: "old partners"); the stand-ins until those arrive.
    const logos2026 = (p.past2026 && p.past2026.logos) || [];
    v.homePartners = <PartnersStrip alt label="" logos={logos2026.length ? logos2026 : ptn} onAll={v.goPartners || v.goPartnersAll} />;
    // Vancouver's "Partner with TTFC" form (Nov 30 2026, the owner: "Replicate the partners form on Vancouver on the home
    // page and other pages too").
    v.homeForm = <PartnerContact v={v} phone={phone} place="TTFC 2027" at />;
  }

  // The Toronto 2026 page's year tabs (the owner, Nov 27 2026: "remove 2025"): there was no 2025 edition to show.
  // Nov 30 2026, the owner: "ensure that the tabs are relevant… currently it also has 2027, which is not sensible for the
  // moment. Maybe after february it can be there": 2027 joins once the season's first event (Vancouver, March 29 since
  // Dec 1 2026) is past, from March 30 2027. With one year left there is nothing to switch between, so no tabs at all.
  const showYear = (label) => label !== "2025" && (label !== "2027" || new Date() >= new Date("2027-03-30T00:00:00-04:00"));
  if (Array.isArray(v.years)) { v.years = v.years.filter((y) => y && showYear(y.label)); if (v.years.length < 2) v.years = []; }
  if (Array.isArray(v.ptYears)) { v.ptYears = v.ptYears.filter((y) => y && showYear(y.label)); if (v.ptYears.length < 2) v.ptYears = []; }
  // The Toronto 2026 page's video (Nov 30 2026): the event's own highlight reel, in place of the recap box.
  if (s.screen === "past") {
    v.recapPlayer = <HighlightVideo src={HIGHLIGHTS_2026.src} poster={HIGHLIGHTS_2026.poster} title={HIGHLIGHTS_2026.title} radius={phone ? 12 : 16} />;
    v.recapCaption = HIGHLIGHTS_2026.title;
  }
  // The Toronto 2026 page: that event's whole agenda, above its speakers.
  // Dec 9 2026 (the owner: match the Vancouver agenda): no magenta "featured" rows here, and the date pill shows.
  if (s.screen === "past" && p.pastSessions && p.pastSessions.length) {
    v.pastAgenda = <div className="nx-inpast"><DayGlance full sessions={p.pastSessions.map((r) => ({ ...r, featured: false, media: mediaOf(r) }))} id={phone ? "m-agenda" : "ev-agenda"} head={{ eyebrow: "Toronto 2026", date: "October 26–27, 2026", tz: "ET" }} /></div>;
  }

  // An event's page is the full page once it has an agenda or confirmed speakers of its own, or when Admin › Event
  // pages says "full" (Dec 9 2026, Montréal); until then it is the
  // coming-soon page (the boards fixed this by city: only Vancouver was ever the full page).
  if (s.screen === "event" && city !== "van") {
    const ownAgenda = !!(p.data && Array.isArray(p.data.sessionsData) && p.data.sessionsData.some((r) => r && r.time));
    const ready = c.pageMode === "full" ? true : c.pageMode === "coming-soon" ? false : (ownAgenda || !!own);
    v.isEventFull = ready;
    v.isEventSoon = !ready;
    // Dec 9 2026 (the owner: "why are there two contact forms"): the full page has its own enquiry form, so the one
    // added above for the coming-soon page would be a second copy.
    if (ready) v.partnerBlock = null;
  }

  // Event page.
  if (s.screen === "event") {
    // The countdown ticks every second, and the date reads like a ticket stub (only once the date is fixed).
    if (c.hasCountdown && c.startDate) v.countdown = <Countdown target={countdownTarget(c.startDate, city)} />;
    // Nov 26 2026 (the owner: "redundancy"): the date is in the banner, the countdown and the timeline already,
    // so this strip shows it once, as text with the weekday, beside the same kind of icon as the other facts.
    if (c.startDate) { const wd = weekdayOf(c.startDate), wd2 = c.endDate && c.endDate > c.startDate ? weekdayOf(c.endDate) : ""; const days = wd2 && wd2 !== wd ? `${wd}–${wd2}` : wd; if (days && c.date && !String(c.date).startsWith(wd)) v.c = { ...v.c, date: `${days}, ${c.date}` }; }
    // One page per event (the owner, Nov 27 2026): the whole agenda and every speaker of this event are here.
    if (hasAgenda) v.dayGlance = <DayGlance alt full sessions={rows} id={phone ? "m-agenda" : "ev-agenda"} head={agendaHead(city, c)} apply={applyFor(c)} plan={<ItineraryBar city={city} />} />;
    // Up to eight of the event's own speakers on its page; with more, "See all speakers" opens its whole list
    // (…/speakers). Partners likewise past twelve (…/partners). The owner, Nov 27 2026: "only open and show the CTA
    // when there are enough partners/speakers".
    const fullList = p.route && p.route.full;
    const spkShown = fullList === "speakers" || !own ? own : own.slice(0, 8);
    if (own) v.evOnStage = <OnStage three={spkShown.length > 4} speakers={withOpen(spkShown)} id={phone ? "m-speakers" : "ev-speakers"}
      onAll={!fullList && own.length > 8 ? go(`${cityPath(city)}/speakers`) : undefined} />;
    v.ptAll = !fullList && (p.evPartnerCount || 0) > 12 ? go(`${cityPath(city)}/partners`) : null;
    if (onSale) v.passes = <Passes types={types} onBuy={openTix} onPower={toPower} extra={<ToolsBand kind="buy" city={s.city || ""} mini />} />;
    // A coming-soon event has no agenda, speakers or partners sections yet, so header 2's links had nowhere to
    // land (found on Montreal, Nov 27 2026). Each gets a short "coming soon" section with the same address.
    if (v.isEventSoon) {
      v.evSoon = <SoonSections onPartner={v.openPage && v.openPage.partner} invited={v.evInvited}
        ids={phone ? { agenda: "m-agenda", speakers: "m-speakers", partners: "m-partners" } : { agenda: "ev-agenda", speakers: "ev-speakers", partners: "ev-partners" }} />;
    }
  }

  // Nov 27 2026 (the owner: "Remove sponsorship packages completely. We want to capture the lead. So, we will
  // send it after the person has provided the details"). The packages comparison is gone from the Sponsor page,
  // the Partners page and every event page; the Sponsor page asks for the visitor's details instead.
  // Dec 22 2026 (the owner: the two tools are shown "when I click on tickets, sponsorship etc."): over the form.
  if (v.pg && v.pg.partner) v.sponsorCompare = <><div className="nx-wrap nx-tools-at"><ToolsBand kind="sell" city={s.city || ""} /></div><PartnerForm onSend={sendPartner("sponsor page")} /></>;
  // Every event's Exhibit page is "coming soon" until exhibiting is finalised (Dec 1 2026, the owner).
  // Dec 1 2026: until the event's "Exhibit page is ready" switch is on (Admin › Event pages).
  if (v.pg && v.pg.exhibit && !c.exhibitOpen) v.exhibitSoon = <><ExhibitSoon city={c.name || "this event"} /><div className="nx-wrap nx-tools-at"><ToolsBand kind="sell" city={s.city || ""} /></div></>;
  // An event's Exhibitors page asks would-be exhibitors to get in touch (the owner, Nov 27 2026: "provide contact
  // us form for exhibitor page. The exhibitor page should be linked to an event"). The enquiry names the event.
  if (v.pg && v.pg.exhibitors && s.city) {
    const evName = s.city === "tor" ? "The Flagship Event - Toronto" : `${c.name || "the"} City Briefing`;
    v.exForm = (
      <PartnerForm id={phone ? "m-exform" : "ev-exform"} ghost="Exhibit" initial={["Exhibit"]} button="Send enquiry"
        title={<>Exhibit at the <em>{evName}</em></>}
        lead={`Want a booth or demo pod at the ${evName}? Tell us about your company and the team will send you the options.`}
        onSend={(f, interests) => self.run("Sending your enquiry", () => sendForm("exhibit", f, { interests: interests.join(", "), event: cityPath(s.city) }), "Thanks. The team will reply soon")} />
    );
  }
  // The banner's title (the owner, Nov 26 2026): a City Briefing reads "The City Briefing - Vancouver".
  if (s.screen === "event" && city !== "tor" && c.name) v.evHeading = `The City Briefing - ${c.name}`;
  // One name for the Flagship everywhere (website feedback, Nov 30 2026: "the URL says national-festival, the menu says
  // Flagship Event, the page says Toronto Flagship. Pick one name"): The Flagship Event - Toronto, at /flagship-event.
  if (city === "tor" && v.c) { v.c = { ...v.c, title: "The Flagship Event - Toronto" }; if (s.screen === "event") v.evHeading = "The Flagship Event - Toronto"; }

  // The Agenda page.
  v.isAgenda = s.screen === "agenda";
  if (v.isAgenda && isGallery) {
    // An event's gallery page (Dec 6 2026, approved boards 19–20), drawn in the Agenda page's slot.
    const past = !!p.route.past;
    v.agendaPage = (
      <GalleryPage ev={p.galleryEv} rail={past ? null : v.seasonRail}
        label={past ? "Toronto 2026 · Oct 26–27" : [c.name, c.date].filter(Boolean).join(" · ")}
        back={past ? "Toronto 2026" : c.title} onBack={past ? go(PAST) : goEvent}
        next={past ? "The 2027 season opens in Vancouver on March 30, then Montreal, Toronto, Calgary and Ottawa, and the Flagship Event in Toronto in November." : ""}
        onTickets={past && onSale ? openTix : null} />
    );
  } else if (v.isAgenda) {
    v.agendaPage = (
      <AgendaPage rail={v.seasonRail} sessions={rows} onTickets={onSale ? openTix : null} tz={agendaHead(city, c).tz} apply={applyFor(c)} plan={hasAgenda ? <ItineraryBar city={city} /> : null}
        hero={{ img: c.img, label: [c.name, c.date].filter(Boolean).join(" · "), title: "Agenda", line: c.blurb, back: c.title, onBack: goEvent }} />
    );
  }

  // The Speakers page's banner.
  if (s.screen === "speakers") {
    v.spkHero = <PageHero img={c.img} label={[c.name, c.date].filter(Boolean).join(" · ")} title="Speakers" line={v.spkIntro} back={c.title} onBack={goEvent} />;
    // Every speaker card opens that speaker's page.
    if (v.spkList) v.spkList = v.spkList.map((x) => (x.name ? { ...x, open: go(speakerPath(x.name)) } : x));
  }

  // A speaker's page.
  v.isSpeaker = s.screen === "speaker";
  if (v.isSpeaker) {
    const doc = p.speakerDoc;   // undefined while loading, null when nobody matches
    v.speakerPage = doc === undefined ? <main className="nx-page" style={{ minHeight: "70vh" }} aria-busy="true" /> : (
      <SpeakerPage sp={doc} rail={v.seasonRail} eventLabel={doc && doc.eventLabel} eventTitle={(doc && doc.eventTitle) || c.title}
        talks={doc ? doc.talks : null} others={doc ? withOpen(doc.others || []) : null}
        onBack={goAllSpeakers} onAll={goAllSpeakers} onAgenda={goAgenda} onTickets={onSale ? openTix : null} />
    );
  }

  // Awards: the key dates under the season timeline.
  if (s.screen === "awards") v.awDates = <KeyDates items={AWARD_DATES} />;
  // ---- Contact page (Nov 26 2026, the owner: the cards "are not selectable", and after sending "there is no
  // confirmation on screen"). Picking a card says who the message is for; after sending, the form gives way to
  // a confirmation that stays put (the small "Thanks" note at the bottom was easy to miss). ----
  {
    const st = self.state || {};
    const topic = CONTACT_TOPICS[st.topic] ? st.topic : "general";
    const T = CONTACT_TOPICS[topic];
    const say = (m) => (self.toast || self.toastIt).call(self, m);
    v.topic = topic;
    v.pickTopicEv = (e) => {
      const card = e.target && e.target.closest ? e.target.closest("[data-topic-key]") : null;
      if (!card || e.target.closest("a")) return;      // the email address itself still opens the mail app
      self.setState({ topic: card.dataset.topicKey });
    };
    v.pickTopicKey = (e) => {
      if ((e.key !== "Enter" && e.key !== " ") || !e.target.matches || !e.target.matches("[data-topic-key]")) return;
      e.preventDefault();
      self.setState({ topic: e.target.dataset.topicKey });
    };
    v.topicNote = `About: ${T.label}. Goes to ${T.inbox}.`;
    if (st.page === "contact") {
      v.submitForm = (e) => {
        const f = fieldsNear(e && (e.currentTarget || e.target));
        if (!String(f.name || "").trim()) { say("Add your name first"); return; }
        if (!EMAIL_RE.test(String(f.email || "").trim())) { say("Add a valid email address"); return; }
        if (!String(f.message || "").trim()) { say("Write a short message first"); return; }
        Promise.resolve(self.run("Sending", () => sendForm(T.form, f, { page: "contact", topic: T.label }), "")).then((ok) => {
          if (ok !== false) self.setState({ contactSent: { email: String(f.email).trim(), topic: T.label } });
        });
      };
      if (st.contactSent) {
        v.contactDone = <ContactDone email={st.contactSent.email} topic={st.contactSent.topic} inbox={T.inbox}
          onAgain={(e) => { if (e && e.preventDefault) e.preventDefault(); self.setState({ contactSent: null }); }} />;
      }
    }
  }
  // ---- What each ticket includes, in the purchase panel (Nov 26 2026, the owner: "the inclusions are not shown
  // in the Ticket Purchase Experience. Fix this for mobile and desktop"). The list staff write in Admin › Tickets
  // sits under the ticket's line, on the computer drawer and the phone sheet alike. ----
  if (Array.isArray(v.tickets)) {
    v.tickets = v.tickets.map((tk, tkAt) => {
      const clean = (a) => (Array.isArray(a) ? a : []).map((x) => String(x || "").trim()).filter(Boolean);
      const list = clean(tk.inclusions);
      // Dec 6 2026 (the owner): what the ticket does NOT include (Admin › Tickets › Not included), under the list.
      const out = clean(tk.exclusions);
      // Dec 6 2026 (the owner): "Early bird price. Goes to $999 after Sept 30, 2027…" over the lists, never a struck-out price.
      const after = priceAfterLine({ cents: tk.cents != null ? tk.cents : tk.c, after: tk.after, ends: tk.ends, limited: tk.limited });
      return { ...tk, incl: (
        <>
          {/* Dec 6 2026, the owner: the tax statement with every price. */}
          <p className="nl-tax">CAD + applicable taxes</p>
          {after ? <p className="nl-after">{after}</p> : null}
          {list.length ? <ul className="nl-incl" aria-label={`${tk.name} includes`}>{list.map((x) => <li key={x}>{withPower(x, tk.pass)}</li>)}</ul> : null}
          {out.length ? <ul className="nl-incl nl-excl" aria-label={`${tk.name} doesn't include`}>{out.map((x) => <li key={x}><span className="nl-sr">Not included: </span>{x}</li>)}</ul> : null}
          {/* Dec 22 2026 (the owner: "clearly visible when seeing the tickets. Currently, I have to scroll to the
              end"): one small line over the first pass (CSS order: -1 lifts it above the pass's name). */}
          {tkAt === 0 ? <ToolsBand kind="buy" city={s.city || ""} slim mini /> : null}
        </>
      ) };
    });
  }
  // The same on the banner itself once the record is in: an event (or the home page) that shows a video and has
  // no photo of its own gets no stand-in photo behind the video while it loads. Visitors who never get the video
  // (data saver, reduced motion) keep the stand-in, so they are not left with an empty banner.
  if (s.screen === "home" || s.screen === "event") {
    // Dec 1 2026, the owner: the home page no longer borrows the promoted event's photo (it was the Toronto flagship's)
    // while its video loads: the banner stays plain until the video plays, unless Admin › Home page has a picture of its own.
    const ownPic = s.screen === "home" ? !!(p.homeOwn && p.homeOwn.img) : !!c.ownPhoto;
    const bare = p.heroWait || (s.screen === "home" ? !ownPic : (!!v.heroVideo && !ownPic && !heroStillOnly({ anyDevice: true })));
    if (bare) {
      if (v.c) v.c = { ...v.c, img: BLANK };
      if (s.screen === "home") {
        const base = v.homeHero || { alt: c.title, eyebrow: homeEyebrow(c), title: c.title, blurb: c.blurb, credit: c.credit, posD: c.posD || "center", pos: c.pos || c.posD || "center" };
        v.homeHero = { ...base, img: BLANK, credit: "" };
      }
      v.hideCredit = true;
    }
  }
  return v;
}
