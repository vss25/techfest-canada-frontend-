# The Flagship is on October 21-22, 2027 (Dec 22 2026, the owner): the boards still said November 2027.
# Already applied. Re-run only on freshly regenerated boards, after patches 1 to 5:
#   python3 tools/newlook_patch6.py src/redesign/approved
import sys
ROOT = sys.argv[1]

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, f"expected {count} of {old[:90]!r}, found {n}"
    return s.replace(old, new)

# The city's own month and date: used only until the event record has a start date.
CITY = ("month: 'Nov', date: 'November 2027'", "month: 'Oct', date: 'October 2027'")

f = ROOT + '/ApprovedSite.jsx'
s = open(f).read()
s = rep(s, *CITY)
s = rep(s, 'Nov 2027 · Flagship</span>', 'Oct 2027 · Flagship</span>')
s = rep(s, 'Winners announced at The Flagship Event - Toronto in November 2027.', 'Winners announced at The Flagship Event - Toronto on October 21–22, 2027.')
s = rep(s, "'Awards Night · Toronto, Nov 2027'", "'Awards Night · Toronto, Oct 21–22, 2027'")
s = rep(s, '<strong>Awards Night</strong> · November 2027, Toronto', '<strong>Awards Night</strong> · October 21–22, 2027, Toronto')
open(f, 'w').write(s)

f = ROOT + '/ApprovedPhone.jsx'
s = open(f).read()
s = rep(s, *CITY)
open(f, 'w').write(s)
