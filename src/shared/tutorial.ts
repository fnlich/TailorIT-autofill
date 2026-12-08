/*
 * 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page's path, one constant for every place that names it: the
 * worker opens it on install and for the sidebar's link (background/index.ts), the panel's set-up and Settings views
 * link to it (ui/panel), and the sidebar on the page routes a click on that link to the worker (content/ui/sidebar.ts).
 * An extension page under no manifest key (entrypoints/tutorial), never web-accessible.
 */

/** The practice page, as runtime.getURL takes it. */
export const TUTORIAL_PAGE = '/tutorial.html';
