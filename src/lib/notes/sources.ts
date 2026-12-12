// The websites a note is checked against, and why each one is on the list. The search is limited
// to these sites, and src/lib/notes/search.ts drops any result that isn't on one of them.

export interface TrustedSite {
  domain: string; // host, optionally with a path (bbc.co.uk/bitesize)
  name: string;
  publisher: string;
  why: string;
  caution?: string;
}

export const TRUSTED_SITES: TrustedSite[] = [
  {
    domain: "ncert.nic.in", name: "NCERT", publisher: "National Council of Educational Research and Training, Government of India",
    why: "Writes the textbooks CBSE schools teach from, and publishes them free as PDFs on this site.",
    caution: "Mostly PDFs, so a search finds fewer NCERT pages than web pages from other sites.",
  },
  {
    domain: "openstax.org", name: "OpenStax", publisher: "Rice University (non-profit)",
    why: "Free, peer-reviewed textbooks for school and first-year university courses, written by subject experts.",
  },
  {
    domain: "khanacademy.org", name: "Khan Academy", publisher: "Khan Academy (non-profit)",
    why: "Lessons and articles written and reviewed by its own subject experts, aimed at school students.",
  },
  {
    domain: "bbc.co.uk/bitesize", name: "BBC Bitesize", publisher: "BBC",
    why: "The BBC's revision site, written to UK exam specifications (GCSE, National 5, A level).",
    caution: "Only pages under /bitesize count. The rest of bbc.co.uk, such as BBC News, is filtered out.",
  },
  {
    domain: "britannica.com", name: "Encyclopaedia Britannica", publisher: "Encyclopaedia Britannica, Inc.",
    why: "Articles by named experts and checked by professional editors. Includes Britannica Kids and Britannica for students.",
  },
  {
    domain: "libretexts.org", name: "LibreTexts", publisher: "LibreTexts project (started at UC Davis)",
    why: "Open textbooks written and adapted by university teachers.",
    caution: "Quality varies between books, because many teachers contribute.",
  },
  {
    domain: "nasa.gov", name: "NASA", publisher: "US National Aeronautics and Space Administration",
    why: "The primary source for space science and Earth science facts.",
  },
  {
    domain: "wikipedia.org", name: "Wikipedia", publisher: "Wikimedia Foundation (written by volunteers)",
    why: "Covers almost every school topic, and its rules require facts to cite published sources.",
    caution: "Anyone can edit it, so a page can be wrong for a while. That's why a flag needs the exact sentence quoted, which you can open and judge yourself.",
  },
];

export const TRUSTED_DOMAINS = TRUSTED_SITES.map((s) => s.domain);
