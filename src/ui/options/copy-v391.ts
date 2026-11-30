/*
 * v3.9.1 (TailorIT's v391 AUTO, its SP PLAN X-g, X-i): the words the automatic job adds add, apart from
 * src/shared/copy.ts's page words, as copy-api9.ts keeps the closed-link reports'. Only the options page and the
 * sidebar's views (the disclosure, the disclosure shown again, the set-up view) read this file. Drafts for the owner's
 * review.
 */
export const V391_COPY = {
  /** Options › Job postings: the closed-link reports' switch (copy-api9.ts) and the automatic adds' below it. */
  options: {
    heading: 'Job postings',
    intro: 'TailorIT can add the job postings you open, and take closed ones out of its job search once checked.',
    toggle: 'Add new jobs I open to TailorIT automatically',
    toggleHelp: "Sends a posting's address when TailorIT reads its platform, never the page's text; the job joins TailorIT's shared jobs.",
  },
  /** The first-run disclosure's line for the automatic adds (stored.ts DISCLOSURE_VERSION 18), after the reports'.
   *  v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX2; the ext review's MEDIUM-1): version 19 adds one clause to its first
   *  sentence, every word of 18 kept: the posting a careers page shows from its Greenhouse or Ashby job board goes by
   *  the board's address as soon as the page shows it (background/index.ts frame/hello, X-add), never the page's. */
  disclosure: "Unless you turn off Add new jobs I open to TailorIT automatically in its settings, it also checks the address of each page you open in a normal window, in this browser and without keeping it, against the job platforms' posting addresses your TailorIT can read (Greenhouse, Lever, SmartRecruiters, Dayforce and the others your TailorIT lists, and a staffing firm's Bullhorn career portal on its own site); when one matches, it sends your TailorIT that posting's address alone, at most once a day for each posting, never the page's text and never from a private window; and on an employer's careers page that shows a Greenhouse or Ashby job board's posting (with Company career sites on), it sends that posting's address on its board in the same way, as soon as the page shows it, never the careers page's own. Your TailorIT then reads the posting from its platform and adds it to the jobs it shares with everyone who uses it, not to your tracker, keeping no note of who opened it; this browser keeps only a fingerprint of each posting it sent, for a day at most and never past closing the browser.",
} as const;
