# The venue card's heading (Dec 22 2026, the owner: "update the venue"): the boards say "Venue announced with tickets"
# even when the event has a venue. The heading (and on the phone, the line under it) now take the page's own values,
# with the boards' wording as the fallback. Already applied. Re-run only on freshly regenerated boards, after patches 1 to 4:
#   python3 tools/newlook_patch5.py src/redesign/approved
import sys
ROOT = sys.argv[1]

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, f"expected {count} of {old[:90]!r}, found {n}"
    return s.replace(old, new)

f = ROOT + '/ApprovedSite.jsx'
s = open(f).read()
s = rep(s, '<strong style={{"fontSize": "22px"}}>Venue announced with tickets</strong>', '<strong style={{"fontSize": "22px"}}>{v.venueHead || "Venue announced with tickets"}</strong>')
open(f, 'w').write(s)

f = ROOT + '/ApprovedPhone.jsx'
s = open(f).read()
s = rep(s, '<strong style={{"fontSize": "16px"}}>Venue announced with tickets</strong><span style={{"fontSize": "14px", "lineHeight": "22px", "color": "#3F3F46"}}>{v.c.venueLine || ',
        '<strong style={{"fontSize": "16px"}}>{v.venueHead || "Venue announced with tickets"}</strong><span style={{"fontSize": "14px", "lineHeight": "22px", "color": "#3F3F46"}}>{v.venueSub || v.c.venueLine || ')
open(f, 'w').write(s)
