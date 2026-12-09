/* Who's invited to The City Briefing - Montréal (April 14, 2027), from the Montréal prospectus ("The City Briefing -
   Montréal 1207", pages 5-14, Dec 9 2026; the owner: "get the logos based on this for montreal and update who's invited
   like we did for vancouver"). Logos are cut from the prospectus (public/invited/montreal-2027/); an entry without one is
   shown by name. Where the prospectus gives several bodies one logo (the Canada wordmark, Cégep Édouard-Montpetit), the
   name goes under it (named). Government and Regulators is text in the prospectus: a body whose logo is elsewhere in it
   uses that one, federal departments use the Government of Canada signature as on Vancouver, the rest are names.
   Shown on Montréal's event page until it has partners of its own (newLookVals.jsx). */
const LOGO = "/invited/montreal-2027/";
const CANADA = "/invited/vancouver-2027/gov/government-of-canada.svg";
export const MONTREAL_INVITED_NOTE = "Organizations shown represent key audience groups and do not imply confirmed attendance, sponsorship or endorsement.";

export const MONTREAL_2027_INVITED = [
  { title: "Primes and Manufacturers", cats: [
    { title: "Primes & OEMs", orgs: [{ name: "Airbus Canada", logo: LOGO + "airbus-canada.png" }, { name: "Bombardier", logo: LOGO + "bombardier.png" }, { name: "Bell Textron Canada", logo: LOGO + "bell-textron-canada.png" }, { name: "Pratt & Whitney Canada", logo: LOGO + "pratt-and-whitney-canada.png" }, { name: "CAE", logo: LOGO + "cae.png" }, { name: "Rolls-Royce Canada", logo: LOGO + "rolls-royce-canada.png" }, { name: "Safran Canada", logo: LOGO + "safran-canada.png" }] },
    { title: "Systems & Avionics", orgs: [{ name: "Thales Canada Avionics", logo: LOGO + "thales-canada-avionics.png" }, { name: "Collins Aerospace (RTX)", logo: LOGO + "collins-aerospace-rtx.png" }, { name: "Kontron", logo: LOGO + "kontron.png" }, { name: "Mannarino Systems", logo: LOGO + "mannarino-systems.png" }, { name: "NGC Aérospatiale", logo: LOGO + "ngc-aerospatiale.png" }] },
    { title: "Airports & Operators", orgs: [{ name: "Air Canada", logo: LOGO + "air-canada.png" }, { name: "Air Transat", logo: LOGO + "air-transat.png" }, { name: "Chorus", logo: LOGO + "chorus.png" }, { name: "Aéroports de Montréal", logo: LOGO + "aeroports-de-montreal.png" }, { name: "YMX Innovation" }] },
    { title: "Structures & Precision Machining", orgs: [{ name: "Mecachrome" }, { name: "Sonaca Montréal", logo: LOGO + "sonaca-montreal.png" }, { name: "Héroux-Devtek", logo: LOGO + "heroux-devtek.png" }, { name: "Groupe Meloche", logo: LOGO + "groupe-meloche.png" }, { name: "Abipa" }, { name: "Nétur", logo: LOGO + "netur.png" }, { name: "Apex Précision", logo: LOGO + "apex-precision.png" }, { name: "MTLS Aerostructure", logo: LOGO + "mtls-aerostructure.png" }, { name: "Magnetico" }] },
    { title: "Composites, Coatings & Treatment", orgs: [{ name: "M1 Composites", logo: LOGO + "m1-composites.png" }, { name: "FDC Aéro Composites", logo: LOGO + "fdc-aero-composites.png" }, { name: "Tecnickrome", logo: LOGO + "tecnickrome.png" }, { name: "Shockform", logo: LOGO + "shockform.png" }, { name: "Thermetco", logo: LOGO + "thermetco.png" }, { name: "AP&C", logo: LOGO + "ap-and-c.png" }, { name: "Groupe DCM", logo: LOGO + "groupe-dcm.png" }] },
    { title: "MRO & Aftermarket", orgs: [{ name: "Avianor", logo: LOGO + "avianor.png" }, { name: "AJW Technique", logo: LOGO + "ajw-technique.png" }, { name: "Optima Aéro", logo: LOGO + "optima-aero.png" }, { name: "VAC Aéro", logo: LOGO + "vac-aero.png" }, { name: "Mitchell Aerospace", logo: LOGO + "mitchell-aerospace.png" }, { name: "Derichebourg Aéronautique", logo: LOGO + "derichebourg-aeronautique.png" }, { name: "Air Canada Technical", logo: LOGO + "air-canada.png", named: true }] },
    { title: "Industrial & Metals Base", orgs: [{ name: "Rio Tinto Alcan", logo: LOGO + "rio-tinto-alcan.png" }, { name: "Alcoa", logo: LOGO + "alcoa.png" }, { name: "Velan", logo: LOGO + "velan.png" }, { name: "Héroux", logo: LOGO + "heroux-devtek.png" }, { name: "Canam", logo: LOGO + "canam.png" }, { name: "Soucy", logo: LOGO + "soucy.png" }, { name: "Alstom", logo: LOGO + "alstom.png" }, { name: "Nova Bus", logo: LOGO + "nova-bus.png" }, { name: "Prevost", logo: LOGO + "prevost.png" }, { name: "BRP", logo: LOGO + "brp.png" }, { name: "Lion Electric", logo: LOGO + "lion-electric.png" }, { name: "Taiga", logo: LOGO + "taiga.png" }] },
  ] },
  { title: "Technology Companies", cats: [
    { title: "Artificial Intelligence", orgs: [{ name: "Mila", logo: LOGO + "mila.png" }, { name: "IVADO", logo: LOGO + "ivado.png" }, { name: "Scale AI", logo: LOGO + "scale-ai.png" }, { name: "CRIM", logo: LOGO + "crim.png" }, { name: "Google DeepMind", logo: LOGO + "google-deepmind.png" }, { name: "Microsoft", logo: LOGO + "microsoft.png" }, { name: "Meta", logo: LOGO + "meta.png" }, { name: "Samsung", logo: LOGO + "samsung.png" }, { name: "IBM", logo: LOGO + "ibm.png" }, { name: "ServiceNow", logo: LOGO + "servicenow.png" }, { name: "Mistral AI", logo: LOGO + "mistral-ai.png" }, { name: "Cohere", logo: LOGO + "cohere.png" }, { name: "Dassault Systèmes", logo: LOGO + "dassault-systemes.png" }, { name: "CAE", logo: LOGO + "cae.png" }, { name: "Siemens Digital Industries", logo: LOGO + "siemens-digital-industries.png" }, { name: "Altitude Aerospace", logo: LOGO + "altitude-aerospace.png" }, { name: "Mannarino Systems", logo: LOGO + "mannarino-systems.png" }, { name: "NGC Aérospatiale", logo: LOGO + "ngc-aerospatiale.png" }, { name: "Kontron", logo: LOGO + "kontron.png" }] },
    { title: "Robotics", orgs: [{ name: "Kinova", logo: LOGO + "kinova.png" }, { name: "Mecademic", logo: LOGO + "mecademic.png" }, { name: "Robotiq", logo: LOGO + "robotiq.png" }, { name: "Tyto Robotics", logo: LOGO + "tyto-robotics.png" }, { name: "Polycontrols", logo: LOGO + "polycontrols.png" }, { name: "Volatus Aerospace", logo: LOGO + "volatus-aerospace.png" }, { name: "Jaunt Air Mobility" }, { name: "Laflamme Aéro" }, { name: "Flying Whales", logo: LOGO + "flying-whales.png" }, { name: "EXO Tactik", logo: LOGO + "exo-tactik.png" }, { name: "AP&C", logo: LOGO + "ap-and-c.png" }, { name: "Shockform", logo: LOGO + "shockform.png" }, { name: "Fusium", logo: LOGO + "fusium.png" }] },
    { title: "Quantum Computing", orgs: [{ name: "Nord Quantique", logo: LOGO + "nord-quantique.png" }, { name: "Anyon Systems" }, { name: "PINQ²", logo: LOGO + "pinq2.png" }, { name: "DistriQ", logo: LOGO + "distriq.png" }, { name: "Institut quantique", logo: LOGO + "institut-quantique.png", named: true }, { name: "Polytechnique Montréal", logo: LOGO + "polytechnique-montreal.png" }, { name: "Université de Montréal", logo: LOGO + "universite-de-montreal.png" }] },
    { title: "Cybersecurity", orgs: [{ name: "In-Sec-M", logo: LOGO + "in-sec-m.png" }, { name: "Prompt", logo: LOGO + "prompt.png" }, { name: "Canadian Cybersecurity Network", logo: LOGO + "canadian-cybersecurity-network.png" }, { name: "CCTX", logo: LOGO + "cctx.png" }, { name: "Thales Canada", logo: LOGO + "thales-canada-avionics.png" }, { name: "CGI", logo: LOGO + "cgi.png" }, { name: "Bell", logo: LOGO + "bell.png" }, { name: "Dragos", logo: LOGO + "dragos.png" }, { name: "Claroty", logo: LOGO + "claroty.png" }, { name: "Nozomi Networks", logo: LOGO + "nozomi-networks.png" }, { name: "Rockwell Verve", logo: LOGO + "rockwell-verve.png" }, { name: "Siemens", logo: LOGO + "siemens-digital-industries.png" }] },
    { title: "CleanTech", orgs: [{ name: "Reaction Dynamics", logo: LOGO + "reaction-dynamics.png" }, { name: "Pratt & Whitney Canada", logo: LOGO + "pratt-and-whitney-canada.png" }, { name: "Calogy Solutions", logo: LOGO + "calogy-solutions.png" }, { name: "Pyrowave", logo: LOGO + "pyrowave.png" }, { name: "Thermetco", logo: LOGO + "thermetco.png" }, { name: "Tecnickrome", logo: LOGO + "tecnickrome.png" }, { name: "M1 Composites", logo: LOGO + "m1-composites.png" }, { name: "Derichebourg Aéronautique", logo: LOGO + "derichebourg-aeronautique.png" }, { name: "Hydro-Québec", logo: LOGO + "hydro-quebec.png" }, { name: "Énergir", logo: LOGO + "energir.png" }] },
  ] },
  { title: "Enablers and Capital", cats: [
    { title: "MRO & Aftermarket", orgs: [{ name: "Avianor", logo: LOGO + "avianor.png" }, { name: "AJW Technique", logo: LOGO + "ajw-technique.png" }, { name: "Optima Aéro", logo: LOGO + "optima-aero.png" }, { name: "VAC Aéro", logo: LOGO + "vac-aero.png" }, { name: "Mitchell Aerospace", logo: LOGO + "mitchell-aerospace.png" }, { name: "M1 Composites", logo: LOGO + "m1-composites.png" }, { name: "Air Canada Technical", logo: LOGO + "air-canada.png", named: true }] },
    { title: "Certification & Airworthiness", orgs: [{ name: "CRIAQ", logo: LOGO + "criaq.png" }, { name: "CTA", logo: LOGO + "cta.png", named: true }, { name: "Mannarino Systems", logo: LOGO + "mannarino-systems.png" }, { name: "Altitude Aerospace", logo: LOGO + "altitude-aerospace.png" }, { name: "Transport Canada Civil Aviation", logo: LOGO + "transport-canada-civil-aviation.png", named: true }, { name: "NRC Aerospace", logo: LOGO + "nrc-aerospace.png", named: true }, { name: "KPMG", logo: LOGO + "kpmg.png" }, { name: "Deloitte", logo: LOGO + "deloitte.png" }] },
    { title: "Trade Controls, ITB & Offsets", orgs: [{ name: "Norton Rose Fulbright", logo: LOGO + "norton-rose-fulbright.png" }, { name: "Fasken", logo: LOGO + "fasken.png" }, { name: "McCarthy Tétrault", logo: LOGO + "mccarthy-tetrault.png" }, { name: "BCF", logo: LOGO + "bcf.png" }, { name: "Controlled Goods Program", logo: LOGO + "transport-canada-civil-aviation.png", named: true }] },
    { title: "Workforce & Training", orgs: [{ name: "CAMAQ", logo: LOGO + "camaq.png" }, { name: "ÉNA", logo: LOGO + "cta.png", named: true }] },
    { title: "Public & Strategic", orgs: [{ name: "Investissement Québec", logo: LOGO + "investissement-quebec.png" }, { name: "Canada Economic Development", logo: LOGO + "canada-economic-development.png" }, { name: "Export Development Canada", logo: LOGO + "export-development-canada.png" }, { name: "BDC", logo: LOGO + "bdc.png" }, { name: "Canada Growth Fund", logo: LOGO + "canada-growth-fund.png" }] },
    { title: "Venture", orgs: [{ name: "Inovia Capital", logo: LOGO + "inovia-capital.png" }, { name: "Real Ventures", logo: LOGO + "real-ventures.png" }, { name: "White Star Capital", logo: LOGO + "white-star-capital.png" }, { name: "Brightspark", logo: LOGO + "brightspark.png" }, { name: "Panache", logo: LOGO + "panache.png" }, { name: "BDC Capital", logo: LOGO + "bdc.png", named: true }] },
    { title: "Institutional, Labour & Corporate", orgs: [{ name: "CDPQ", logo: LOGO + "cdpq.png" }, { name: "Fonds de solidarité FTQ", logo: LOGO + "fonds-de-solidarite-ftq.png" }, { name: "Fondaction", logo: LOGO + "fondaction.png" }, { name: "Desjardins Capital", logo: LOGO + "desjardins-capital.png" }, { name: "Boeing", logo: LOGO + "boeing.png" }] },
  ] },
  { title: "Industry Associations", cats: [
    { title: "Aerospace, Technology and Engineering", orgs: [{ name: "Aéro Montréal", logo: LOGO + "aero-montreal.png" }, { name: "Espace Aéro", logo: LOGO + "espace-aero.png" }, { name: "CRIAQ", logo: LOGO + "criaq.png" }, { name: "AIAC", logo: LOGO + "aiac.png" }, { name: "Scale AI", logo: LOGO + "scale-ai.png" }, { name: "DistriQ", logo: LOGO + "distriq.png" }, { name: "In-Sec-M", logo: LOGO + "in-sec-m.png" }, { name: "Prompt", logo: LOGO + "prompt.png" }, { name: "Canadian Cybersecurity Network", logo: LOGO + "canadian-cybersecurity-network.png" }, { name: "Canadian Robotics Council", logo: LOGO + "canadian-robotics-council.png" }, { name: "Foresight Canada", logo: "/invited/vancouver-2027/foresight-canada.png" }, { name: "Ordre des ingénieurs du Québec", logo: LOGO + "ordre-des-ingenieurs-du-quebec.png" }, { name: "Réseau Trans-Al", logo: LOGO + "reseau-trans-al.png" }, { name: "AluQuébec", logo: LOGO + "aluquebec.png" }] },
    { title: "Manufacturing, Supply Chain and Business", orgs: [{ name: "STIQ", logo: LOGO + "stiq.png" }, { name: "CAMAQ", logo: LOGO + "camaq.png" }, { name: "MEQ", logo: LOGO + "meq.png" }, { name: "CME", logo: LOGO + "cme.png" }, { name: "CCMM", logo: LOGO + "ccmm.png" }, { name: "Montréal International", logo: LOGO + "montreal-international.png" }, { name: "Conseil du patronat du Québec", logo: LOGO + "conseil-du-patronat-du-quebec.png" }, { name: "FCCQ", logo: LOGO + "fccq.png" }, { name: "Propulsion Québec", logo: LOGO + "propulsion-quebec.png" }] },
  ] },
  { title: "Government and Regulators", cats: [
    { title: "Federal", orgs: [
      { name: "ISED", logo: CANADA, named: true },
      { name: "Canada Economic Development", logo: LOGO + "canada-economic-development.png" },
      { name: "DND and the ITB Programme", logo: CANADA, named: true },
      { name: "Transport Canada", logo: CANADA, named: true },
      { name: "Canadian Space Agency", logo: CANADA, named: true },
      { name: "National Research Council", logo: CANADA, named: true },
      { name: "Global Affairs Canada", logo: CANADA, named: true },
      { name: "Controlled Goods Program", logo: CANADA, named: true },
    ] },
    { title: "Québec", orgs: [
      { name: "Ministère de l'Économie, de l'Innovation et de l'Énergie" },
      { name: "Investissement Québec", logo: LOGO + "investissement-quebec.png" },
      { name: "IQ International", logo: LOGO + "investissement-quebec.png", named: true },
      { name: "Relations internationales Québec" },
      { name: "Emploi-Québec" },
      { name: "CPMT" },
      { name: "Hydro-Québec", logo: LOGO + "hydro-quebec.png" },
    ] },
    { title: "Regional", orgs: [
      { name: "Montréal International", logo: LOGO + "montreal-international.png" },
      { name: "Communauté métropolitaine de Montréal" },
      { name: "Ville de Montréal" },
      { name: "Ville de Longueuil" },
      { name: "Ville de Mirabel" },
      { name: "Aéroports de Montréal", logo: LOGO + "aeroports-de-montreal.png" },
      { name: "YMX Innovation" },
    ] },
  ] },
];
