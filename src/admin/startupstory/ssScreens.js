/* The StartupStory screens by address (under /admin): the staff panel (pages/Admin.jsx) and a StartupStory editor's
   own panel (SSBrandPanel.jsx) mount the same list. Each screen checks the StartupStory role itself (SSPage). The
   menu entries are in ../nav.js (the "startupstory" workspace). */
import SSOverview from "./SSOverview";
import SSStories from "./SSStories";
import SSStoryEditor from "./SSStoryEditor";
import SSInterviews from "./SSInterviews";
import SSStartups from "./SSStartups";
import SSFunding from "./SSFunding";
import SSHubs from "./SSHubs";
import SSSubmissions from "./SSSubmissions";
import SSLeads from "./SSLeads";
import SSPlacements from "./SSPlacements";
import SSStaff from "./SSStaff";
import SSSiteText from "./SSSiteText";

export const SS_ROUTES = [
  ["ss", SSOverview],
  ["ss/stories", SSStories],
  ["ss/stories/:id", SSStoryEditor],
  ["ss/interviews", SSInterviews],
  ["ss/startups", SSStartups],
  ["ss/funding", SSFunding],
  ["ss/hubs", SSHubs],
  ["ss/submissions", SSSubmissions],
  ["ss/leads", SSLeads],
  ["ss/placements", SSPlacements],
  ["ss/staff", SSStaff],
  ["ss/site-text", SSSiteText],
];
