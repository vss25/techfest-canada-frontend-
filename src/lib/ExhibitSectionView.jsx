/* The Exhibit section as staff set it (Admin › Event pages), drawn with the approved board's markup.
   Used by useExhibitSection.jsx. */
import { EXHIBIT_DEFAULTS } from "./exhibitSection";

export const OWN = "data-exhibit-own";

/** The design's own link or button in a section: "link1", "link2", "floor". */
function designControl(section, which) {
  if (!section) return null;
  const kids = [...section.children].filter((n) => !n.hasAttribute(OWN));
  if (section.id === "m-exhibit") {
    if (which === "link1") return kids.find((n) => n.tagName === "A") || null;
    if (which === "floor") return kids.find((n) => n.tagName === "BUTTON") || null;
    return null;
  }
  const inner = kids[0];
  if (!inner) return null;
  const links = inner.firstElementChild ? [...inner.firstElementChild.querySelectorAll("a")] : [];
  if (which === "link1") return links[0] || null;
  if (which === "link2") return links[1] || null;
  if (which === "floor") return [...inner.children].filter((n) => n.tagName === "A").pop() || null;
  return null;
}

function Link({ link, section, which, style, className, button }) {
  const original = designControl(section, which);
  const href = link.href || (original && original.getAttribute("href")) || "#";
  const onClick = (e) => {
    if (link.href) return;               // their own address: a normal link
    e.preventDefault();
    if (original) original.click();      // where the design's link goes (its page, the floor plan)
  };
  const external = /^https:\/\//.test(link.href);
  const keep = which === "floor" ? { "data-floor-own": "" } : {};
  if (button) return <button type="button" {...keep} className={className} onClick={link.href ? () => window.open(link.href, external ? "_blank" : "_self") : onClick} style={style}>{link.label}</button>;
  return <a href={href} {...keep} className={className} onClick={onClick} style={style} {...(external ? { target: "_blank", rel: "noopener" } : {})}>{link.label}</a>;
}

function FloorBox({ plan, height, radius, border, wide }) {
  // Dec 9 2026 (the owner: "remove it completely until we find the floor plan"): no plan and no note of staff's own = no box.
  if (!plan.floorImage && (!plan.floorNote || plan.floorNote === EXHIBIT_DEFAULTS.floorNote)) return null;
  return (
    <div style={{ ...(wide ? { flex: "1 1 460px" } : {}), height: `${height}px`, borderRadius: `${radius}px`, background: "#1F1847", ...(border ? { border: "1px solid #2A2357" } : {}), position: "relative", overflow: "hidden" }}>
      {plan.floorImage
        ? <img src={plan.floorImage} alt="Floor plan" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />
        : <span style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center", fontSize: "14px", lineHeight: "22px", color: "#D4D4D8" }}>{plan.floorNote}</span>}
    </div>
  );
}

/* The approved board's markup (ApprovedSite.jsx / ApprovedPhone.jsx, #ev-exhibit / #m-exhibit), with staff's content. */
export function Desktop({ plan, section }) {
  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "88px 32px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "48px 72px" }}>
      <div style={{ flex: "1 1 420px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={{ margin: "0", fontSize: "40px", lineHeight: "48px", fontWeight: "700", letterSpacing: "-0.015em" }}>{plan.heading}</h2>
        {plan.text ? <p style={{ margin: "0", fontSize: "17px", lineHeight: "27px", color: "#D4D4D8" }}>{plan.text}</p> : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", fontSize: "16px", fontWeight: "600" }}>
          <Link link={plan.link1} section={section} which="link1" className="p-link" style={{ color: "#FFFFFF" }} />
          {plan.link2 ? <Link link={plan.link2} section={section} which="link2" className="p-link" style={{ color: "#FFFFFF" }} /> : null}
        </div>
      </div>
      {plan.floorLink ? (
        // The design's link sat after the box; with a real plan linked it goes under the box, so the two columns keep their widths.
        <div style={{ flex: "1 1 460px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <FloorBox plan={plan} height={320} radius={16} border />
          <Link link={plan.floorLink} section={section} which="floor" className="p-link" style={{ color: "#FFFFFF", fontSize: "16px", fontWeight: "600", alignSelf: "flex-start" }} />
        </div>
      ) : <FloorBox plan={plan} height={320} radius={16} border wide />}
    </div>
  );
}

export function Phone({ plan, section }) {
  return (
    <>
      <h2 style={{ margin: "0", fontSize: "26px", lineHeight: "32px", fontWeight: "700" }}>{plan.heading}</h2>
      <FloorBox plan={plan} height={180} radius={12} />
      <Link link={plan.link1} section={section} which="link1" style={{ color: "#FFFFFF", fontSize: "16px", fontWeight: "600", textUnderlineOffset: "4px" }} />
      {plan.floorLink ? (
        <Link button link={plan.floorLink} section={section} which="floor" className="m-press"
          style={{ height: "46px", border: "1px solid #FFFFFF", borderRadius: "10px", background: "transparent", color: "#FFFFFF", fontFamily: "inherit", fontSize: "15px", fontWeight: "600" }} />
      ) : null}
    </>
  );
}

