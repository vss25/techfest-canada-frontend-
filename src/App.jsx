import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { currentEventPath } from "./lib/events";
import { lazy, Suspense, useEffect } from "react";
import Home from "./pages/Home";
/* Phase 4 (IA build-out) pages. NOTE: "/" is the COMPOSED homepage (src/pages/HomeFeatured.jsx):
   the seasonal featured-event home on top of the full existing homepage — every section of
   src/pages/Home.jsx still renders, in its original order, under the featured block, and
   Home.jsx itself is untouched in behaviour (it gained two optional slots: header / before).
   src/pages/FeaturedHome.jsx stays the standalone featured-only page (unrouted); its
   CityList is reused by the composition. Nothing live is removed or displaced. */
const CityHub = lazy(() => import("./pages/CityHub"));
const EventLanding = lazy(() => import("./pages/EventLanding"));
const Highlights = lazy(() => import("./pages/Highlights"));
const NationalPartners = lazy(() => import("./pages/NationalPartners"));
const AwardsYear = lazy(() => import("./pages/AwardsYear"));
/* Every other page is its own chunk, fetched when it opens (Oct 31 2026): the script every visit starts with went
   from 941 kB to 414 kB. The <Suspense> around <Routes> covers them; moving between pages keeps the current one on
   screen until the next has loaded (React Router navigates in a transition). AboutUs stays: the homepage shows it. */
const Speakers = lazy(() => import("./pages/Speakers"));
const SpeakerProfile = lazy(() => import("./pages/Speakerprofile"));
const Sponsors = lazy(() => import("./pages/Sponsors"));
const Tickets = lazy(() => import("./pages/Tickets"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Resources = lazy(() => import("./pages/Resources"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Contact = lazy(() => import("./pages/Contact"));
import PreviewBar from "./components/PreviewBar";
import NextEventTickets from "./components/NextEventTickets";
import BrandHome from "./redesign/BrandHome";
const ApprovedSite = lazy(() => import("./redesign/approved/ApprovedSite"));
// The approved design, live: every screen of board 12 at its own address (redesign step 2).
const ApprovedRoute = lazy(() => import("./redesign/approved/LiveSite"));
// The site's two tools (Dec 22 2026): "plan my day" and the ROI calculator (src/redesign/approved/ToolPages.jsx).
const ItineraryPage = lazy(() => import("./redesign/approved/ToolPages").then((m) => ({ default: m.ItineraryPage })));
const RoiPage = lazy(() => import("./redesign/approved/ToolPages").then((m) => ({ default: m.RoiPage })));
const tool = (el) => <Suspense fallback={<div style={{ minHeight: "100vh", background: "#0C091F" }} aria-busy="true" />}>{el}</Suspense>;
const live = (fallback) => <Suspense fallback={<div style={{ minHeight: "100vh", background: "#151035" }} aria-busy="true" />}><ApprovedRoute fallback={fallback} /></Suspense>;
import "./redesign/skin.css";
import ProtectedRoute from "./components/ProtectedRoute";
import AboutUs from "./components/AboutUs";
const AuthSuccess = lazy(() => import("./pages/AuthSuccess"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
import TicketBar from "./components/TicketBar";
import AdminRoute from "./components/AdminRoute";
const Sponsor = lazy(() => import("./pages/Sponsor"));
const Exhibit = lazy(() => import("./pages/Exhibit"));
const IndiaPavilion = lazy(() => import("./pages/IndiaPavilion"));
const PavilionPayment = lazy(() => import("./pages/PavilionPayment"));
const Brochures = lazy(() => import("./pages/Brochures"));
const Venue = lazy(() => import("./pages/Venue"));
import ScrollToTop from "./components/ScrollToTop";
const Awards = lazy(() => import("./pages/Awards"));
const Volunteer = lazy(() => import("./pages/Volunteer"));
const Partners2026 = lazy(() => import("./pages/partners2026"));
const Organizers = lazy(() => import("./pages/Organizers"));
const LinkedinLanding = lazy(() => import("./pages/Linkedin"));
const Media = lazy(() => import("./pages/Media"));
const CompleteProfile = lazy(() => import("./pages/CompleteProfile"));
const AppLogin = lazy(() => import("./pages/AppLogin"));
// Unlinked RSVP page: reached only by typing thetechfestival.com/rsvp (noindex, not in any menu).
const Rsvp = lazy(() => import("./pages/Rsvp"));
// Unlinked "I'm attending" page: opened from the campaign email (noindex, not in any menu).
const Attending = lazy(() => import("./pages/Attending"));
// Unlinked page the TTFC app opens (Oct 22 2026): a session's discussion or a poll as a LinkedIn post (noindex, not in any menu).
const ShareLinkedin = lazy(() => import("./pages/ShareLinkedin"));
// A Catalyst Awards winner: the certificate (PDF / JPG) and Share on LinkedIn; /awards shows it in an iframe.
const AwardWinner = lazy(() => import("./pages/AwardWinner"));
// "How the leaderboard works" (Oct 22 2026; appreciation, not a prize, since Oct 27): opened from the apps' leaderboard.
const Swag = lazy(() => import("./pages/Swag"));
// "Stay updated": the TTFC 2027 waitlist (Oct 23 2026).
const StayUpdated = lazy(() => import("./pages/StayUpdated"));
// "Rate the app" (Oct 27 2026): a notification's link; phones go straight to their store's review page. noindex.
const Rate = lazy(() => import("./pages/Rate"));
// The TTFC 2026 attendee survey (Oct 26 2026): the link the apps and the survey email open (?t=<personal token>). noindex.
const Survey = lazy(() => import("./pages/Survey"));
// "Programme": TTFC 2026 at a glance (Oct 24 2026): key times, the agenda, speakers, exhibitors, the 2027 waitlist.
const Programme = lazy(() => import("./pages/Programme"));
// Catalyst Awards jury portal: unlinked, noindex, light only (src/jury). Loaded only when someone opens it.
const JuryPortal = lazy(() => import("./jury/JuryPortal"));
// The TTFC 2026 fact sheet (Oct 23 2026): UNLISTED, only at its direct link /fact-sheet/<token> (src/lib/factSheetRoute.js).
// Not in any menu, footer or sitemap; noindex. Its own chunk, so its text isn't in the main bundle.
const FactSheet = lazy(() => import("./pages/FactSheet"));
import { FACT_SHEET_PATH, isFactSheetPath } from "./lib/factSheetRoute";
import CookieConsent from "./components/CookieConsent";
import { AnnouncementBar, AgendaGate } from "./components/SiteNotices";
// Search engines (Oct 31 2026): each address's title, canonical… (src/seo/routes.js), and a page for unknown addresses.
import RouteSeo from "./seo/RouteSeo";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import NotFound from "./pages/NotFound";

// The staff panel is loaded only when someone opens it.
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
/* No "Get the TTFC app" pop-up on the website any more (Oct 24 2026). The iPhone and Android apps open our pages in
   the phone's browser, so it told people who already have the app to download it (the organiser: it "should only
   be for people who are using web apps"). The web app has its own, with this device's store only
   (src/app/components/StorePrompt.jsx). The footer's badges stay; the homepage section and the menu card too, except
   for visitors who came from the store apps (?source=ios …, src/lib/nativeVisit.js, noted in main.jsx). */

/* The jury portal (/awards/jury-admin) is a focused tool for the Catalyst Awards jury, and the unlisted fact sheet
   a one-page document: no ticket bar, announcement or cookie banner on them. The router matches paths
   ignoring case, except the fact sheet's: only its exact link opens it (any other spelling is an unknown page). */
const isJuryPath = (p) => /^\/awards\/jury-admin(\/|$)/i.test(p);
// A Catalyst Awards winner inside the /awards page's dialog (?embed=1): just the winner, none of the site's bars.
const isEmbeddedWinner = (p, q) => /^\/awards\/winners\//i.test(p) && new URLSearchParams(q).get("embed") === "1";
/* /:city/:year/main-event… and /national-festival… → /:city/:year/flagship-event… (the same page, sub-page, query and #anchor). */
function OldEventAddress() {
  const loc = useLocation();
  return <Navigate to={currentEventPath(loc.pathname) + loc.search + loc.hash} replace />;
}

function OffJury({ children }) {
  const { pathname, search } = useLocation();
  return isJuryPath(pathname) || isFactSheetPath(pathname) || isEmbeddedWinner(pathname, search) ? null : children;
}

/* The staff panel's light / dark choice (src/admin/theme.js; index.html applies it before the
   first paint), so the loading screen matches the panel even when arriving from another page. */
function adminLight() {
  const set = document.documentElement.getAttribute("data-admin-theme");
  if (set) return set === "light";
  try {
    const choice = localStorage.getItem("ttfc.admin.theme");
    if (choice === "light" || choice === "dark") return choice === "light";
  } catch { /* storage blocked: follow the device */ }
  return !!window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
}

function AdminLoading() {
  return <div style={{ minHeight: "100vh", background: adminLight() ? "#F4F2F9" : "#0B0716" }} aria-busy="true" />;
}

/* ================= SYSTEM THEME DETECTOR ================= */
function applySystemTheme() {
  // Redesign (Nov 2026): the approved design has one light look and no dark mode.
  document.documentElement.setAttribute("data-theme", "light");
}

function App() {
  useEffect(() => {
    applySystemTheme();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applySystemTheme();
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <RouteSeo />
      <OffJury><AnnouncementBar /></OffJury>
      <PreviewBar />
      <RouteErrorBoundary>
      <Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}>
      <Routes>
        <Route path="/" element={live(null)} />
        <Route path="/approved-preview" element={<Suspense fallback={null}><ApprovedSite /></Suspense>} />
        <Route path="/programme" element={<AgendaGate><Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><Programme /></Suspense></AgendaGate>} />
        <Route path="/speakers" element={live(null)} />
        <Route path="/speakers/:slug" element={live(<SpeakerProfile />)} />
        <Route path="/sponsors" element={<Sponsors />} />
        {/* The next event's tickets in the new design (the old page sold TTFC 2026 passes). */}
        <Route path="/tickets" element={<NextEventTickets />} />
        <Route path="/tickets/checkout" element={<Checkout />} />
        <Route path="/first-timers" element={<Navigate to="/" replace />} />
        {/* Briefings page hidden (Oct 2026); src/pages/Briefings.jsx kept for later */}
        <Route path="/briefings" element={<Navigate to="/" replace />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/on-demand" element={<Resources />} />
        {/* The attendee dashboard was retired (the app replaces it); keep old links working. */}
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/contact" element={live(null)} />
        <Route path="/about" element={live(null)} />
        {/* Nov 27 2026 (the owner: agenda belongs to an event): the 2026 agenda is on the Toronto 2026 page. */}
        <Route path="/agenda" element={<Navigate to="/highlights/2026#agenda" replace />} />
        <Route
          path="/admin-login"
          element={
            <Suspense fallback={<AdminLoading />}>
              <AdminLogin />
            </Suspense>
          }
        />
        <Route
          path="/admin/*"
          element={
            <AdminRoute>
              <Suspense fallback={<AdminLoading />}>
                <Admin />
              </Suspense>
            </AdminRoute>
          }
        />
        <Route path="/auth-success" element={<AuthSuccess />} />
        <Route path="/sponsor" element={live(null)} />
        <Route path="/exhibit" element={live(null)} />
        <Route path="/exhibitors" element={live(null)} />
        <Route path="/faqs" element={live(null)} />
        <Route path="/speak" element={live(null)} />
        <Route path="/news" element={live(null)} />
        <Route path="/app" element={live(null)} />
        <Route path="/exhibit/india-pavilion" element={<IndiaPavilion />} />
        <Route path="/exhibit/india-pavilion/pay" element={<PavilionPayment />} />
        <Route path="/brochures" element={<Brochures />} />
        <Route path="/my-itinerary" element={tool(<ItineraryPage />)} />
        <Route path="/roi-calculator" element={tool(<RoiPage />)} />
        <Route path="/venue" element={live(null)} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/awards" element={live(null)} />
        <Route path="/awards/nominations" element={<Awards />} />
        <Route path="/awards/winners/:id" element={<Suspense fallback={<div style={{ minHeight: "100vh", background: "#06020f" }} aria-busy="true" />}><AwardWinner /></Suspense>} />
        <Route path="/awards/jury-admin/*" element={<Suspense fallback={<div style={{ minHeight: "100vh", background: "#f6f4fa" }} aria-busy="true" />}><JuryPortal /></Suspense>} />
        {/* KYC form hidden (13 Oct 2026); the page is kept in src/pages/KycForm.jsx */}
        <Route path="/kyc" element={<Navigate to="/" replace />} />
        <Route path="/volunteer" element={live(null)} />
        <Route path="/partners2026" element={<Partners2026 />} />
        <Route path="/organizers" element={<Organizers />} />
        <Route path="/linkedin" element={<LinkedinLanding />} />
        <Route path="/media" element={live(null)} />
        <Route path="/complete-profile" element={<CompleteProfile />} />
        <Route path="/app-login" element={<AppLogin />} />
        <Route path="/rsvp" element={<Suspense fallback={<div style={{ minHeight: "100vh", background: "#06020f" }} aria-busy="true" />}><Rsvp /></Suspense>} />
        <Route path="/attending" element={<Suspense fallback={<div style={{ minHeight: "100vh", background: "#06020f" }} aria-busy="true" />}><Attending /></Suspense>} />
        <Route path="/share/linkedin" element={<Suspense fallback={<div style={{ minHeight: "100vh", background: "#06020f" }} aria-busy="true" />}><ShareLinkedin /></Suspense>} />
        <Route path="/swag" element={<Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><Swag /></Suspense>} />
        <Route path="/stay-updated" element={<Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><StayUpdated /></Suspense>} />
        <Route path="/rate" element={<Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><Rate /></Suspense>} />
        <Route path="/survey" element={<Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><Survey /></Suspense>} />
        <Route path={FACT_SHEET_PATH} caseSensitive element={<Suspense fallback={<div style={{ minHeight: "100vh" }} aria-busy="true" />}><FactSheet /></Suspense>} />
        {/* ===== Phase 4: city + event route layer (city before year, no country segment) =====
            The flat 2026 routes above stay live: they ARE the 2026 edition's pages. The new
            layer is additive — /:city hubs and /:city/:year/(briefing|main-event) event pages
            with agenda / speakers / tickets underneath the event, never under the city. */}
        <Route path="/toronto2027" element={<Navigate to="/toronto/2027/flagship-event" replace />} />
        <Route path="/toronto-briefing" element={<Navigate to="/toronto/2027/briefing" replace />} />
        <Route path="/highlights" element={<Highlights />} />
        <Route path="/highlights/2026" element={live(<Highlights />)} />
        <Route path="/highlights/2026/gallery" element={live(<NotFound />)} />
        <Route path="/highlights/:year" element={<Highlights />} />
        <Route path="/partners" element={live(null)} />
        <Route path="/partners/:year" element={<NationalPartners />} />
        <Route path="/awards/:year" element={<AwardsYear />} />
        <Route path="/:city" element={<CityHub />} />
        {/* The event type is spelled out (not :eventType) so these never catch the admin panel's
            three-part addresses (/admin/content/speakers ranked higher than /admin/* and showed "Page not found"). */}
        <Route path="/:city/:year/briefing" element={live(<EventLanding section="overview" type="briefing" />)} />
        <Route path="/:city/:year/briefing/agenda" element={live(<EventLanding section="agenda" type="briefing" />)} />
        <Route path="/:city/:year/briefing/speakers" element={live(<EventLanding section="speakers" type="briefing" />)} />
        <Route path="/:city/:year/briefing/speakers/:speakerSlug" element={<EventLanding section="speaker" type="briefing" />} />
        <Route path="/:city/:year/briefing/tickets" element={live(<EventLanding section="tickets" type="briefing" />)} />
        {/* An event's own pages (Exhibitors, Venue, FAQs, Exhibit, Sponsor, Speak, Media, Volunteer): Nov 27 2026. */}
        <Route path="/:city/:year/briefing/:page" element={live(<NotFound />)} />
        <Route path="/:city/:year/flagship-event" element={live(<EventLanding section="overview" type="main-event" />)} />
        <Route path="/:city/:year/flagship-event/agenda" element={live(<EventLanding section="agenda" type="main-event" />)} />
        <Route path="/:city/:year/flagship-event/speakers" element={live(<EventLanding section="speakers" type="main-event" />)} />
        <Route path="/:city/:year/flagship-event/speakers/:speakerSlug" element={<EventLanding section="speaker" type="main-event" />} />
        <Route path="/:city/:year/flagship-event/tickets" element={live(<EventLanding section="tickets" type="main-event" />)} />
        <Route path="/:city/:year/flagship-event/:page" element={live(<NotFound />)} />
        {/* The Flagship's page (Nov 25 2026: it was /main-event). The old address still opens: it moves on to
            the new one, with whatever came after it (agenda, speakers, tickets). */}
        <Route path="/:city/:year/main-event/*" element={<OldEventAddress />} />
        <Route path="/:city/:year/national-festival/*" element={<OldEventAddress />} />
        {/* Any other address: "Page not found", noindex (src/pages/NotFound.jsx). */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      </RouteErrorBoundary>
      <OffJury><TicketBar /></OffJury>
      <OffJury><CookieConsent /></OffJury>
    </BrowserRouter>
  );
}

export default App;
