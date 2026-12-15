/* The ON:SITE website's staging address (the `staging` branch of its own Vercel project). It sits behind Vercel
   sign-in, and shows published content only: sending a page to staging in the panel doesn't change it yet. */
export const ONSITE_STAGING = "https://meetonsite-frontend-git-staging-ttfc-projects.vercel.app";
export const ONSITE_LIVE = "https://meetonsite.com";

/* The ON:SITE pages, in the left pane's order (Dec 15 2026, the owner: "can you update this left pane for
   ON:Site"). Each opens at /admin/content/onsite/<slug> ("home" is /admin/content/onsite). `held`: no section
   is shown on the site yet (the old application forms), listed apart so nobody expects them on meetonsite.com.
   The slugs match the pages of src/data/onsitePages.json and of the ON:SITE site's own content. */
export const ONSITE_PAGES = [
  { slug: "home", title: "Landing page" },
  { slug: "format", title: "The Format" },
  { slug: "about", title: "About ON:SITE" },
  { slug: "sponsors", title: "For Partners" },
  { slug: "buyers", title: "For Buyers" },
  { slug: "delegates", title: "For Delegates" },
  { slug: "faqs", title: "FAQs" },
  { slug: "categories", title: "Technology Categories" },
  { slug: "buyer-application", title: "Buyer Application", held: true },
  { slug: "delegate-application", title: "Delegate Application", held: true },
  { slug: "sponsor-enquiry", title: "Sponsor Enquiry", held: true },
];
export const onsitePagePath = (slug) => (!slug || slug === "home" ? "/admin/content/onsite" : `/admin/content/onsite/${slug}`);

/* Unsaved changes on the open ON:SITE page, so the left pane can ask before it leaves them. */
export const onsiteUnsaved = { dirty: false };
export const leaveOnsitePage = () => !onsiteUnsaved.dirty || window.confirm("Leave this page without saving your changes?");
