import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { useStore } from "../lib/store";
import { cms, setEvent } from "../lib/cms";
import { Sheet } from "./ui";

/* =========================================================
   Which event the app is showing, and switching to another
   (Dec 10 2026). The owner: "Ensure all information in the app
   is based on the same source as its for the website. I want to
   ensure most things are server side so I don't have to rely on
   app update to introduce something."

   A small chip with the event's name ("Vancouver · Briefing
   2027", the website's event pill) on Home and the Schedule. A
   tap opens the list of events from the server's feed
   (GET /api/app/events), soonest first, each with its date and
   "Live now" / "Past event". Choosing one switches the Schedule,
   speakers, partners, dates, venue and countdown to that event
   (lib/cms.js setEvent); the choice is kept on this device.
   Nothing shows while the feed has fewer than two events (or
   hasn't been read): there is nothing to switch to.
========================================================= */

const NOTE = { live: "Live now", past: "Past event" };

export default function EventSwitcher({ className = "" }) {
  const c = useStore(cms);
  const [open, setOpen] = useState(false);
  const events = c.events || [];
  if (events.length < 2 || !c.event) return null;
  const label = c.event.label || c.event.name;
  return (
    <>
      <button type="button" className={`chip chip--menu event-chip pressable ${className}`} onClick={() => setOpen(true)}
        aria-haspopup="dialog" aria-label={`Event: ${label}. Change event`}>
        <span className="ellipsis">{label}</span><ChevronDown aria-hidden="true" className="chev" />
      </button>
      {/* On <body>: the Schedule's pinned header is its own layer, which would trap and clip the sheet. */}
      {open && createPortal(
      <Sheet open onClose={() => setOpen(false)} title="Choose an event" medium>
        <div className="event-list" role="list">
          {events.map((e) => {
            const on = e.eventKey === c.eventKey;
            const note = [e.dateLabel, NOTE[e.status]].filter(Boolean).join(" · ");
            return (
              <button key={e.eventKey} type="button" role="listitem" className={"list-row event-row pressable" + (on ? " event-row--on" : "")}
                aria-current={on ? "true" : undefined}
                onClick={() => { setOpen(false); if (!on) { setEvent(e.eventKey); window.scrollTo(0, 0); } }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b className="ellipsis" style={{ display: "block" }}>{e.label || e.name}</b>
                  {note && <span className="small muted" style={{ display: "block" }}>{note}</span>}
                </span>
                {on && <Check aria-hidden="true" className="event-check" />}
              </button>
            );
          })}
        </div>
      </Sheet>, document.body)}
    </>
  );
}
