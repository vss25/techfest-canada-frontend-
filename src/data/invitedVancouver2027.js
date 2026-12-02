/* Who's invited to The City Briefing - Vancouver (March 29, 2027; was Feb 24), from the Vancouver prospectus ("TTFC City Briefing -
   Vancouver", pages 5-12, Nov 30 2026). Website review: "Instead of Partners to be announced, say Who's invited, and put all
   the logos from the Vancouver prospectus". Logos are cut from the prospectus (public/invited/vancouver-2027/); an entry
   without one is shown by name, as the prospectus does. The prospectus's own note goes with it (INVITED_NOTE).
   Shown on Vancouver's event page until it has partners of its own (newLookVals.jsx). */
const LOGO = "/invited/vancouver-2027/";
const GOV = LOGO + "gov/";
export const INVITED_NOTE = "Organizations shown represent the briefing's key audience groups and do not imply confirmed attendance, sponsorship or endorsement.";

export const VANCOUVER_2027_INVITED = [
  { title: "Asset Owners and Operators", cats: [
    { title: "Data Centres", orgs: [{ name: "TELUS" }, { name: "IREN", logo: LOGO + "iren.png" }] },
    { title: "Utilities", orgs: [{ name: "BC Hydro", logo: LOGO + "bc-hydro.png" }, { name: "FortisBC", logo: LOGO + "fortisbc.png" }, { name: "Creative Energy", logo: LOGO + "creative-energy.png" }] },
    { title: "LNG, Gas & Midstream", orgs: [{ name: "Woodfibre LNG" }, { name: "LNG Canada", logo: LOGO + "lng-canada.png" }, { name: "Tourmaline", logo: LOGO + "tourmaline.png" }, { name: "ARC Resources", logo: LOGO + "arc-resources.png" }, { name: "Cedar LNG" }, { name: "NorthRiver Midstream", logo: LOGO + "northriver-midstream.png" }, { name: "Ksi Lisims LNG", logo: LOGO + "ksi-lisims-lng.png" }] },
    { title: "Mining & Critical Minerals", orgs: [{ name: "Anglo Teck", logo: LOGO + "anglo-teck.png" }, { name: "Hudbay", logo: LOGO + "hudbay.png" }, { name: "New Gold", logo: LOGO + "new-gold.png" }, { name: "Trekor Metals (formerly Taseko)", logo: LOGO + "trekor-metals-formerly-taseko.png" }, { name: "Imperial Metals", logo: LOGO + "imperial-metals.png" }, { name: "FPX Nickel", logo: LOGO + "fpx-nickel.png" }, { name: "Defense Metals", logo: LOGO + "defense-metals.png" }] },
    { title: "Pulp, Paper & Forestry", orgs: [{ name: "West Fraser", logo: LOGO + "west-fraser.png" }, { name: "Domtar", logo: LOGO + "domtar.png" }, { name: "Canfor", logo: LOGO + "canfor.png" }, { name: "Mercer" }, { name: "Kruger", logo: LOGO + "kruger.png" }, { name: "Harmac Pacific", logo: LOGO + "harmac-pacific.png" }] },
    { title: "Cement, Lime & Smelting", orgs: [{ name: "Rio Tinto", logo: LOGO + "rio-tinto.png" }, { name: "Heidelberg Materials", logo: LOGO + "heidelberg-materials.png" }, { name: "Amrize (Lafarge Canada)", logo: LOGO + "amrize-lafarge-canada.png" }, { name: "Graymont", logo: LOGO + "graymont.png" }] },
    { title: "Logistics", orgs: [{ name: "CN", logo: LOGO + "cn.png" }, { name: "CPKC", logo: LOGO + "cpkc.png" }, { name: "DP World", logo: LOGO + "dp-world.png" }, { name: "Port of Vancouver", logo: LOGO + "port-of-vancouver.png" }, { name: "BC Ferries", logo: LOGO + "bc-ferries.png" }, { name: "Seaspan", logo: LOGO + "seaspan.png" }, { name: "Port of Prince Rupert", logo: LOGO + "port-of-prince-rupert.png" }, { name: "Trigon", logo: LOGO + "trigon.png" }] },
    { title: "Public & Institutional", orgs: [{ name: "TransLink", logo: LOGO + "translink.png" }, { name: "YVR", logo: LOGO + "yvr.png" }, { name: "Metro Vancouver", logo: LOGO + "metro-vancouver.png" }, { name: "UBC", logo: LOGO + "ubc.png" }, { name: "SFU", logo: LOGO + "sfu.png" }, { name: "BC Housing", logo: LOGO + "bc-housing.png" }] },
    { title: "Real Estate", orgs: [{ name: "Westbank" }, { name: "BentallGreenOak", logo: LOGO + "bentallgreenoak.png" }, { name: "QuadReal", logo: LOGO + "quadreal.png" }, { name: "Concert Properties", logo: LOGO + "concert-properties.png" }] },
  ] },
  { title: "Technology Companies", cats: [
    { title: "Artificial Intelligence", orgs: [{ name: "Tantalus Systems" }, { name: "DarkVision" }, { name: "Powertech Labs", logo: LOGO + "powertech-labs.png" }, { name: "MineSense", logo: LOGO + "minesense.png" }, { name: "Awesense", logo: LOGO + "awesense.png" }, { name: "Clir", logo: LOGO + "clir.png" }, { name: "Ideon Technologies", logo: LOGO + "ideon-technologies.png" }, { name: "Pani", logo: LOGO + "pani.png" }] },
    { title: "Quantum Computing", orgs: [{ name: "D-Wave Quantum", logo: LOGO + "d-wave-quantum.png" }, { name: "Photonic", logo: LOGO + "photonic.png" }, { name: "1QBit", logo: LOGO + "1qbit.png" }, { name: "BTQ Technologies", logo: LOGO + "btq-technologies.png" }, { name: "Quantum Algorithms Institute", logo: LOGO + "quantum-algorithms-institute.png" }] },
    { title: "Robotics", orgs: [{ name: "Wenco", logo: LOGO + "wenco.png" }, { name: "Eddyfi", logo: LOGO + "eddyfi.png" }, { name: "Novarc Technologies", logo: LOGO + "novarc-technologies.png" }, { name: "Cellula Robotics", logo: LOGO + "cellula-robotics.png" }, { name: "Open Ocean Robotics", logo: LOGO + "open-ocean-robotics.png" }, { name: "Avestec", logo: LOGO + "avestec.png" }, { name: "Rigid Robotics", logo: LOGO + "rigid-robotics.png" }] },
    { title: "Cybersecurity", orgs: [{ name: "Fortinet", logo: LOGO + "fortinet.png" }, { name: "Dragos", logo: LOGO + "dragos.png" }, { name: "Claroty", logo: LOGO + "claroty.png" }, { name: "Nozomi Networks", logo: LOGO + "nozomi-networks.png" }, { name: "D3 Security", logo: LOGO + "d3-security.png" }, { name: "Plurilock", logo: LOGO + "plurilock.png" }, { name: "MM-ISAC", logo: LOGO + "mm-isac.png" }] },
    { title: "CleanTech", orgs: [{ name: "Methanex", logo: LOGO + "methanex.png" }, { name: "Ballard Power", logo: LOGO + "ballard-power.png" }, { name: "General Fusion", logo: LOGO + "general-fusion.png" }, { name: "Carbon Engineering", logo: LOGO + "carbon-engineering.png" }, { name: "Cirba Solutions" }, { name: "Svante", logo: LOGO + "svante.png" }, { name: "Corvus Energy", logo: LOGO + "corvus-energy.png" }, { name: "HTEC", logo: LOGO + "htec.png" }, { name: "Nano One" }, { name: "Moment Energy", logo: LOGO + "moment-energy.png" }, { name: "Mangrove Lithium", logo: LOGO + "mangrove-lithium.png" }, { name: "Arca", logo: LOGO + "arca.png" }] },
  ] },
  { title: "Enablers and Capital", cats: [
    { title: "Enablers", orgs: [{ name: "WSP", logo: LOGO + "wsp.png" }, { name: "AtkinsRéalis", logo: LOGO + "atkinsrealis.png" }, { name: "Stantec", logo: LOGO + "stantec.png" }, { name: "Hatch", logo: LOGO + "hatch.png" }, { name: "Aecon", logo: LOGO + "aecon.png" }, { name: "Ledcor", logo: LOGO + "ledcor.png" }, { name: "CSA Group", logo: LOGO + "csa-group.png" }, { name: "Fasken", logo: LOGO + "fasken.png" }, { name: "Valard" }, { name: "Bennett Jones", logo: LOGO + "bennett-jones.png" }, { name: "Ausenco", logo: LOGO + "ausenco.png" }, { name: "Klohn Crippen Berger" }, { name: "Lawson Lundell" }, { name: "BGC Engineering", logo: LOGO + "bgc-engineering.png" }] },
    { title: "Capital", orgs: [{ name: "BCI", logo: LOGO + "bci.png" }, { name: "Export Development Canada", logo: LOGO + "export-development-canada.png" }, { name: "BDC Capital", logo: LOGO + "bdc-capital.png" }, { name: "Canada Infrastructure Bank", logo: LOGO + "canada-infrastructure-bank.png" }, { name: "Vancity", logo: LOGO + "vancity.png" }, { name: "InBC", logo: LOGO + "inbc.png" }, { name: "NorthX Climate Tech", logo: LOGO + "northx-climate-tech.png" }, { name: "Evok Innovations", logo: LOGO + "evok-innovations.png" }, { name: "Chrysalix", logo: LOGO + "chrysalix.png" }, { name: "Yaletown Partners", logo: LOGO + "yaletown-partners.png" }, { name: "Active Impact", logo: LOGO + "active-impact.png" }, { name: "Renewal Funds", logo: LOGO + "renewal-funds.png" }] },
  ] },
  { title: "Industry Associations", cats: [
    { title: "Business and Industry", orgs: [{ name: "Business Council of BC", logo: LOGO + "business-council-of-bc.png" }, { name: "Greater Vancouver Board of Trade", logo: LOGO + "greater-vancouver-board-of-trade.png" }, { name: "Mining Association of BC", logo: LOGO + "mining-association-of-bc.png" }, { name: "COFI", logo: LOGO + "cofi.png" }, { name: "AME", logo: LOGO + "ame.png" }, { name: "First Nations Major Projects Coalition" }, { name: "WESTAC" }] },
    { title: "Clean Energy, Technology and Engineering", orgs: [{ name: "CanREA" }, { name: "Engineers & Geoscientists BC" }, { name: "Canadian Hydrogen Association", logo: LOGO + "canadian-hydrogen-association.png" }, { name: "Foresight Canada", logo: LOGO + "foresight-canada.png" }, { name: "Canadian Cybersecurity Network", logo: LOGO + "canadian-cybersecurity-network.png" }, { name: "Clean Energy BC", logo: LOGO + "clean-energy-bc.png" }, { name: "ACEC-BC", logo: LOGO + "acec-bc.png" }] },
  ] },
  // Dec 1 2026, the owner ("Logos not showing up only in this category"; then "Use official logos"): the prospectus
  // lists these bodies as text, so each logo is the body's own, from its own website (gov/). A body whose site shows
  // only its government's logo gets that logo with its name under it (named), so the cards still tell them apart.
  { title: "Government and Regulators", cats: [
    { title: "Federal", orgs: [
      { name: "Natural Resources Canada", logo: GOV + "government-of-canada.svg", named: true },
      { name: "Transport Canada", logo: GOV + "government-of-canada.svg", named: true },
      { name: "Major Projects Office", logo: GOV + "major-projects-office.svg" },
      { name: "Canada Energy Regulator", logo: GOV + "canada-energy-regulator.png" },
      { name: "Impact Assessment Agency", logo: GOV + "government-of-canada.svg", named: true },
      { name: "PacifiCan", logo: GOV + "government-of-canada.svg", named: true },
      { name: "Canadian Centre for Cyber Security", logo: GOV + "government-of-canada.svg", named: true },
    ] },
    { title: "British Columbia", orgs: [
      { name: "Energy & Climate Solutions", logo: GOV + "government-of-british-columbia.png", named: true },
      { name: "Mining & Critical Minerals", logo: GOV + "government-of-british-columbia.png", named: true },
      { name: "BC Energy Regulator", logo: GOV + "bc-energy-regulator.svg" },
      { name: "BC Utilities Commission", logo: GOV + "bc-utilities-commission.svg" },
      { name: "Environmental Assessment Office", logo: GOV + "environmental-assessment-office.jpg" },
      { name: "Clean Energy & Major Projects Office", logo: GOV + "government-of-british-columbia.png", named: true },
    ] },
    { title: "Alberta", orgs: [
      { name: "Alberta Energy & Minerals", logo: GOV + "government-of-alberta.svg", named: true },
      { name: "Alberta Energy Regulator", logo: GOV + "alberta-energy-regulator.png" },
      { name: "AESO", logo: GOV + "aeso.svg" },
      { name: "Alberta Utilities Commission", logo: GOV + "alberta-utilities-commission.svg" },
      { name: "Invest Alberta", logo: GOV + "invest-alberta.svg" },
      { name: "Emissions Reduction Alberta", logo: GOV + "emissions-reduction-alberta.png" },
    ] },
  ] },
];
