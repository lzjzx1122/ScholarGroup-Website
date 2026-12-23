/**
 * Maps verbose CS/Systems/AI/Networking/Security/DB/SE conference & journal full names
 * to concise, widely recognized academic abbreviations (e.g. ATC, EuroSys, SOSP, OSDI, ICS, SC).
 *
 * Ordering rule: Journals and more specific conference names MUST precede broader patterns
 * to avoid substring collisions (e.g. ICS before SC, TACL/NAACL before ACL, TKDE before ICDE,
 * VLDBJ before VLDB, TCAD before ICCAD, ASP-DAC before DAC).
 */

interface VenueRule {
  pattern: RegExp;
  short: string;
}

const VENUE_RULES: VenueRule[] = [
  // === Major Journals (matched first so "Transactions/Journal of ..." never collides with conferences) ===
  { pattern: /\btransactions\s+on\s+computer\s+systems\b|\btocs\b/i, short: "TOCS" },
  { pattern: /\btransactions\s+on\s+storage\b|\btos\b/i, short: "TOS" },
  { pattern: /\btransactions\s+on\s+architecture\s+(?:and|&)\s+code\s+optimization\b|\btaco\b/i, short: "TACO" },
  { pattern: /\btransactions\s+on\s+parallel\s+(?:and|&)\s+distributed\s+systems\b|\btpds\b/i, short: "TPDS" },
  { pattern: /\btransactions\s+on\s+computer[- ]aided\s+design\b|\btcad\b/i, short: "TCAD" },
  { pattern: /\btransactions\s+on\s+computers\b|\bieee\s+tc\b/i, short: "IEEE TC" },
  { pattern: /\btransactions\s+on\s+cloud\s+computing\b|\btcc\b/i, short: "TCC" },
  { pattern: /\btransactions\s+on\s+networking\b|\bton\b/i, short: "ToN" },
  { pattern: /\btransactions\s+on\s+mobile\s+computing\b|\btmc\b/i, short: "TMC" },
  { pattern: /\bselected\s+areas\s+in\s+communications\b|\bjsac\b/i, short: "JSAC" },
  { pattern: /\btransactions\s+on\s+information\s+forensics\s+(?:and|&)\s+security\b|\btifs\b/i, short: "TIFS" },
  { pattern: /\btransactions\s+on\s+dependable\s+(?:and|&)\s+secure\s+computing\b|\btdsc\b/i, short: "TDSC" },
  { pattern: /\btransactions\s+on\s+database\s+systems\b|\btods\b/i, short: "TODS" },
  { pattern: /\btransactions\s+on\s+knowledge\s+(?:and|&)\s+data\s+engineering\b|\btkde\b/i, short: "TKDE" },
  { pattern: /\bvldb\s+journal\b|\bvldbj\b/i, short: "VLDBJ" },
  { pattern: /\bpattern\s+analysis\s+(?:and|&)\s+machine\s+intelligence\b|\btpami\b/i, short: "TPAMI" },
  { pattern: /\binternational\s+journal\s+of\s+computer\s+vision\b|\bijcv\b/i, short: "IJCV" },
  { pattern: /\bjournal\s+of\s+machine\s+learning\s+research\b|\bjmlr\b/i, short: "JMLR" },
  { pattern: /\btransactions\s+on\s+machine\s+learning\s+research\b|\btmlr\b/i, short: "TMLR" },
  { pattern: /\btransactions\s+of\s+the\s+association\s+for\s+computational\s+linguistics\b|\btacl\b/i, short: "TACL" },
  { pattern: /\btransactions\s+on\s+software\s+engineering\s+(?:and|&)\s+methodology\b|\btosem\b/i, short: "TOSEM" },
  { pattern: /\btransactions\s+on\s+software\s+engineering\b|\btse\b/i, short: "TSE" },
  { pattern: /\btransactions\s+on\s+programming\s+languages\s+(?:and|&)\s+systems\b|\btoplas\b/i, short: "TOPLAS" },
  { pattern: /\btransactions\s+on\s+graphics\b|\btog\b/i, short: "TOG" },
  { pattern: /\btransactions\s+on\s+visualization\s+(?:and|&)\s+computer\s+graphics\b|\btvcg\b/i, short: "TVCG" },
  { pattern: /\btransactions\s+on\s+image\s+processing\b|\btip\b/i, short: "TIP" },
  { pattern: /\btransactions\s+on\s+neural\s+networks\s+(?:and|&)\s+learning\s+systems\b|\btnnls\b/i, short: "TNNLS" },
  { pattern: /\bjournal\s+of\s+supercomputing\b/i, short: "J. Supercomput." },
  { pattern: /\bjournal\s+of\s+computer\s+science\s+(?:and|&)\s+technology\b|\bjcst\b/i, short: "JCST" },
  { pattern: /\bscience\s+china\s+information\s+sciences?\b|\bchinese\s+science\s+information\s+sciences?\b|\bscis\b/i, short: "SCIS" },
  { pattern: /\bfrontiers\s+of\s+computer\s+science\b|\bfcs\b/i, short: "FCS" },

  // === OS, Systems, Storage, Cloud, Distributed, HPC ===
  { pattern: /\bannual\s+technical\s+conference\b|\b(?:usenix|sigops)\s*atc\b/i, short: "ATC" },
  { pattern: /\beuropean\s+conference\s+on\s+computer\s+systems\b|\beurosys\b/i, short: "EuroSys" },
  { pattern: /\bsymposium\s+on\s+operating\s+systems\s+principles\b|\bsosp\b/i, short: "SOSP" },
  { pattern: /\boperating\s+systems\s+design\s+(?:and|&)\s+implementation\b|\bosdi\b/i, short: "OSDI" },
  { pattern: /\bfile\s+(?:and|&)\s+storage\s+technologies\b|\busenix\s*fast\b|\bfast\s*'?\d{2,4}\b/i, short: "FAST" },
  { pattern: /\bnetworked\s+systems\s+design\s+(?:and|&)\s+implementation\b|\bnsdi\b/i, short: "NSDI" },
  { pattern: /\barchitectural\s+support\s+for\s+programming\s+languages\s+(?:and|&)\s+operating\s+systems\b|\basplos\b/i, short: "ASPLOS" },
  { pattern: /\bsymposium\s+on\s+cloud\s+computing\b|\bsocc\b/i, short: "SoCC" },
  { pattern: /\bworkshop\s+on\s+hot\s+topics\s+in\s+operating\s+systems\b|\bhotos\b/i, short: "HotOS" },
  { pattern: /\bhot\s+topics\s+in\s+storage\b|\bhotstorage\b/i, short: "HotStorage" },
  { pattern: /\bhot\s+topics\s+in\s+networks\b|\bhotnets\b/i, short: "HotNets" },
  { pattern: /\bvirtual\s+execution\s+environments\b|\bvee\b/i, short: "VEE" },
  { pattern: /\binternational\s+systems\s+(?:and|&)\s+storage\s+conference\b|\bsystor\b/i, short: "SYSTOR" },
  { pattern: /\binternational\s+middleware\s+conference\b|\bmiddleware\b/i, short: "Middleware" },
  { pattern: /\bdependable\s+systems\s+(?:and|&)\s+networks\b|\bdsn\b/i, short: "DSN" },
  { pattern: /\bsymposium\s+on\s+reliable\s+distributed\s+systems\b|\bsrds\b/i, short: "SRDS" },
  { pattern: /\bdistributed\s+computing\s+systems\b|\bicdcs\b/i, short: "ICDCS" },
  { pattern: /\bprinciples\s+of\s+distributed\s+computing\b|\bpodc\b/i, short: "PODC" },
  { pattern: /\bconference\s+on\s+machine\s+learning\s+(?:and|&)\s+systems\b|\bmlsys\b/i, short: "MLSys" },
  { pattern: /\bhigh[- ]performance\s+parallel\s+(?:and|&)\s+distributed\s+computing\b|\bhpdc\b/i, short: "HPDC" },
  { pattern: /\bprinciples\s+(?:and|&)\s+practice\s+of\s+parallel\s+programming\b|\bppopp\b/i, short: "PPoPP" },
  // ICS must come before SC so "ACM International Conference on Supercomputing" is never misclassified as SC
  { pattern: /\binternational\s+conference\s+on\s+supercomputing\b|\bics\s*'?\d{2,4}\b|\(\s*ics(?:\s*'?\d{2,4})?\s*\)|^\s*ics\s*$/i, short: "ICS" },
  { pattern: /\bhigh\s+performance\s+computing,\s+networking,\s+storage\s+(?:and|&)\s+analysis\b|\bsupercomputing\s+conference\b|\bsc\s*'?\d{2,4}\b|\(\s*sc(?:\s*'?\d{2,4})?\s*\)|^\s*sc\s*$/i, short: "SC" },
  { pattern: /\bparallel\s+(?:and|&)\s+distributed\s+processing\s+symposium\b|\bipdps\b/i, short: "IPDPS" },
  { pattern: /\binternational\s+conference\s+on\s+parallel\s+processing\b|\bicpp\b/i, short: "ICPP" },
  { pattern: /\badvanced\s+parallel\s+processing\s+technologies\b|\bappt\b/i, short: "APPT" },
  { pattern: /\bparallel\s+architectures\s+(?:and|&)\s+compilation\s+techniques\b|\bpact\b/i, short: "PACT" },
  { pattern: /\beuro-par\b/i, short: "Euro-Par" },
  { pattern: /\bcluster,\s*cloud\s+(?:and|&)\s+internet\s+computing\b|\bccgrid\b/i, short: "CCGrid" },
  { pattern: /\bcluster\s+computing\b|\bieee\s+cluster\b/i, short: "CLUSTER" },

  // === Computer Architecture & EDA ===
  { pattern: /\binternational\s+symposium\s+on\s+computer\s+architecture\b|\bisca\b/i, short: "ISCA" },
  { pattern: /\binternational\s+symposium\s+on\s+microarchitecture\b|\bmicro\s*'?\d{2,4}\b/i, short: "MICRO" },
  { pattern: /\bhigh[- ]performance\s+computer\s+architecture\b|\bhpca\b/i, short: "HPCA" },
  { pattern: /\binternational\s+conference\s+on\s+computer\s+design\b|\biccd\b/i, short: "ICCD" },
  { pattern: /\basia\s+(?:and|&)\s+south\s+pacific\s+design\s+automation\s+conference\b|\basp-?dac\b/i, short: "ASP-DAC" },
  { pattern: /\bdesign\s+automation\s+conference\b|\bdac\b/i, short: "DAC" },
  { pattern: /\bdesign,\s+automation\s+(?:&|and)\s+test\s+in\s+europe\b|\bdate\b/i, short: "DATE" },
  { pattern: /\bcomputer[- ]aided\s+design\b|\biccad\b/i, short: "ICCAD" },
  { pattern: /\bfield[- ]programmable\s+gate\s+arrays\b|\bfpga\b/i, short: "FPGA" },
  { pattern: /\breal[- ]time\s+systems\s+symposium\b|\brtss\b/i, short: "RTSS" },

  // === Networking & Mobile ===
  { pattern: /\bsigcomm\b/i, short: "SIGCOMM" },
  { pattern: /\bmobile\s+computing\s+(?:and|&)\s+networking\b|\bmobicom\b/i, short: "MobiCom" },
  { pattern: /\bmobile\s+systems,\s+applications,\s+(?:and|&)\s+services\b|\bmobisys\b/i, short: "MobiSys" },
  { pattern: /\bcomputer\s+communications\b.*\binfocom\b|\binfocom\b/i, short: "INFOCOM" },
  { pattern: /\bemerging\s+networking\s+experiments\s+(?:and|&)\s+technologies\b|\bconext\b/i, short: "CoNEXT" },
  { pattern: /\binternet\s+measurement\s+conference\b|\bimc\b/i, short: "IMC" },
  { pattern: /\bembedded\s+networked\s+sensor\s+systems\b|\bsensys\b/i, short: "SenSys" },
  { pattern: /\binformation\s+processing\s+in\s+sensor\s+networks\b|\bipsn\b/i, short: "IPSN" },
  { pattern: /\bnetwork\s+protocols\b|\bicnp\b/i, short: "ICNP" },
  { pattern: /\bsigmetrics\b/i, short: "SIGMETRICS" },

  // === Security & Privacy ===
  { pattern: /\bieee\s+symposium\s+on\s+security\s+(?:and|&)\s+privacy\b|\bs&p\b|\boakland\b/i, short: "S&P" },
  { pattern: /\bcomputer\s+(?:and|&)\s+communications\s+security\b|\bccs\b/i, short: "CCS" },
  { pattern: /\busenix\s+security\s+symposium\b|\busenix\s+security\b/i, short: "USENIX Security" },
  { pattern: /\bnetwork\s+(?:and|&)\s+distributed\s+system\s+security\b|\bndss\b/i, short: "NDSS" },
  { pattern: /\beurocrypt\b/i, short: "EUROCRYPT" },
  { pattern: /\bcrypto\b/i, short: "CRYPTO" },
  { pattern: /\bresearch\s+in\s+attacks,\s+intrusions\s+(?:and|&)\s+defenses\b|\braid\b/i, short: "RAID" },
  { pattern: /\bannual\s+computer\s+security\s+applications\s+conference\b|\bacsac\b/i, short: "ACSAC" },
  { pattern: /\besorics\b/i, short: "ESORICS" },

  // === Databases, Data Mining & IR ===
  { pattern: /\bmanagement\s+of\s+data\b|\bsigmod\b/i, short: "SIGMOD" },
  { pattern: /\bvery\s+large\s+data\s*bases\b|\bpvldb\b|\bvldb\b/i, short: "VLDB" },
  { pattern: /\bdata\s+engineering\b|\bicde\b/i, short: "ICDE" },
  { pattern: /\bprinciples\s+of\s+database\s+systems\b|\bpods\b/i, short: "PODS" },
  { pattern: /\bknowledge\s+discovery\s+(?:and|&)\s+data\s+mining\b|\bsigkdd\b|\bkdd\b/i, short: "KDD" },
  { pattern: /\bthe\s+web\s+conference\b|\bworld\s+wide\s+web\b|\bthewebconf\b|\bwww\b/i, short: "WWW" },
  { pattern: /\bresearch\s+(?:and|&)\s+development\s+in\s+information\s+retrieval\b|\bsigir\b/i, short: "SIGIR" },
  { pattern: /\binformation\s+(?:and|&)\s+knowledge\s+management\b|\bcikm\b/i, short: "CIKM" },
  { pattern: /\bweb\s+search\s+(?:and|&)\s+data\s+mining\b|\bwsdm\b/i, short: "WSDM" },
  { pattern: /\bdata\s+mining\b.*\bicdm\b|\bicdm\b/i, short: "ICDM" },

  // === AI, ML, CV, NLP, Robotics ===
  { pattern: /\bneural\s+information\s+processing\s+systems\b|\bneurips\b|\bnips\b/i, short: "NeurIPS" },
  { pattern: /\binternational\s+conference\s+on\s+machine\s+learning\b|\bicml\b/i, short: "ICML" },
  { pattern: /\blearning\s+representations\b|\biclr\b/i, short: "ICLR" },
  { pattern: /\baaai\s+conference\s+on\s+artificial\s+intelligence\b|\baaai\b/i, short: "AAAI" },
  { pattern: /\binternational\s+joint\s+conference\s+on\s+artificial\s+intelligence\b|\bijcai\b/i, short: "IJCAI" },
  { pattern: /\bcomputer\s+vision\s+(?:and|&)\s+pattern\s+recognition\b|\bcvpr\b/i, short: "CVPR" },
  { pattern: /\binternational\s+conference\s+on\s+computer\s+vision\b|\biccv\b/i, short: "ICCV" },
  { pattern: /\beuropean\s+conference\s+on\s+computer\s+vision\b|\beccv\b/i, short: "ECCV" },
  { pattern: /\bnorth\s+american\s+chapter\s+of\s+the\s+association\s+for\s+computational\s+linguistics\b|\bnaacl\b/i, short: "NAACL" },
  { pattern: /\beuropean\s+chapter\s+of\s+the\s+association\s+for\s+computational\s+linguistics\b|\beacl\b/i, short: "EACL" },
  { pattern: /\bassociation\s+for\s+computational\s+linguistics\b|\bacl\s*'?\d{2,4}\b/i, short: "ACL" },
  { pattern: /\bempirical\s+methods\s+in\s+natural\s+language\s+processing\b|\bemnlp\b/i, short: "EMNLP" },
  { pattern: /\bcomputational\s+linguistics\b.*\bcoling\b|\bcoling\b/i, short: "COLING" },
  { pattern: /\bconference\s+on\s+language\s+modeling\b|\bcolm\b/i, short: "COLM" },
  { pattern: /\bartificial\s+intelligence\s+(?:and|&)\s+statistics\b|\baistats\b/i, short: "AISTATS" },
  { pattern: /\buncertainty\s+in\s+artificial\s+intelligence\b|\buai\b/i, short: "UAI" },
  { pattern: /\bautonomous\s+agents\s+(?:and|&)\s+multiagent\s+systems\b|\baamas\b/i, short: "AAMAS" },
  { pattern: /\brobotics\s+(?:and|&)\s+automation\b|\bicra\b/i, short: "ICRA" },
  { pattern: /\bintelligent\s+robots\s+(?:and|&)\s+systems\b|\biros\b/i, short: "IROS" },
  { pattern: /\bconference\s+on\s+robot\s+learning\b|\bcorl\b/i, short: "CoRL" },
  { pattern: /\brobotics:\s*science\s+(?:and|&)\s+systems\b|\brss\b/i, short: "RSS" },

  // === SE & PL ===
  { pattern: /\binternational\s+conference\s+on\s+software\s+engineering\b|\bicse\b/i, short: "ICSE" },
  { pattern: /\bfoundations\s+of\s+software\s+engineering\b|\besec\/fse\b|\bfse\b/i, short: "FSE" },
  { pattern: /\bautomated\s+software\s+engineering\b|\base\b/i, short: "ASE" },
  { pattern: /\bsoftware\s+testing\s+(?:and|&)\s+analysis\b|\bissta\b/i, short: "ISSTA" },
  { pattern: /\bprogramming\s+language\s+design\s+(?:and|&)\s+implementation\b|\bpldi\b/i, short: "PLDI" },
  { pattern: /\bprinciples\s+of\s+programming\s+languages\b|\bpopl\b/i, short: "POPL" },
  { pattern: /\boopsla\b/i, short: "OOPSLA" },
  { pattern: /\bcode\s+generation\s+(?:and|&)\s+optimization\b|\bcgo\b/i, short: "CGO" },

  // === Theory, HCI, Graphics & Multimedia ===
  { pattern: /\btheory\s+of\s+computing\b|\bstoc\b/i, short: "STOC" },
  { pattern: /\bfoundations\s+of\s+computer\s+science\b|\bfocs\b/i, short: "FOCS" },
  { pattern: /\bdiscrete\s+algorithms\b|\bsoda\b/i, short: "SODA" },
  { pattern: /\bhuman\s+factors\s+in\s+computing\s+systems\b|\bchi\s*'?\d{2,4}\b/i, short: "CHI" },
  { pattern: /\buser\s+interface\s+software\s+(?:and|&)\s+technology\b|\buist\b/i, short: "UIST" },
  { pattern: /\bcomputer[- ]supported\s+cooperative\s+work\b|\bcscw\b/i, short: "CSCW" },
  { pattern: /\bsiggraph\s+asia\b/i, short: "SIGGRAPH Asia" },
  { pattern: /\bsiggraph\b/i, short: "SIGGRAPH" },
  { pattern: /\bacm\s+international\s+conference\s+on\s+multimedia\b|\bacm\s+mm\b/i, short: "ACM MM" },

  // === Preprints ===
  { pattern: /\barxiv\b|\bcorr\b/i, short: "arXiv" },
];

function stripYearSuffix(text: string): string {
  return text
    .replace(/\s*['’]?\b(19|20)\d{2}\b\s*/g, " ")
    .replace(/\s*['’]\d{2}\b\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Derive a concise venue abbreviation from a verbose conference/journal name.
 */
export function extractVenueShort(rawVenue: string): string {
  const cleaned = rawVenue.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";

  // 1. Curated academic venue dictionary
  for (const rule of VENUE_RULES) {
    if (rule.pattern.test(cleaned)) {
      return rule.short;
    }
  }

  // 2. Heuristic: extract acronym inside parentheses, e.g. "... (MyConf '25)" or "(XYZ 2026)"
  const parenMatches = [...cleaned.matchAll(/\(([^()]{2,28})\)/g)];
  for (const m of parenMatches) {
    const candidate = stripYearSuffix(m[1]).replace(/[,;:.]+$/, "").trim();
    if (candidate && candidate.length <= 20 && /[A-Za-z]/.test(candidate)) {
      return candidate;
    }
  }

  // 3. Heuristic: strip verbose "Proceedings of the ..." prefix and trailing year
  const stripped = stripYearSuffix(
    cleaned
      .replace(/^proceedings\s+of\s+the\s+/i, "")
      .replace(/^\d+(?:st|nd|rd|th)\s+/i, "")
      .replace(
        /^(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|seventeenth|sixteenth|eighteenth|nineteenth|twentieth|twenty-\w+|thirty-\w+)\s+/i,
        ""
      )
  );

  if (stripped.length <= 24) {
    return stripped || cleaned;
  }

  // 4. Last fallback: concise uppercase acronym or trimmed label
  return stripped.slice(0, 24).trim();
}

/**
 * Display helper for list/card views: always prefers concise abbreviation.
 */
export function getDisplayVenue(pub: {
  venue: string;
  venueShort?: string | null;
}): string {
  if (pub.venueShort && pub.venueShort.trim()) {
    return pub.venueShort.trim();
  }
  return extractVenueShort(pub.venue) || pub.venue;
}
