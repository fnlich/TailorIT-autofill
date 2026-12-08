import '../../shared/zod-setup';
import { createAiEdits } from '../../content/ui/ai-edits';
import { createEdge } from '../../content/ui/edge';
import { createLauncher } from '../../content/ui/launcher';
import { applyStyles, UI_CSS } from '../../content/ui/styles';
import { PAGE_COPY } from '../../shared/copy';
import type { TutorialEditEvent, TutorialOnPage } from '../../ui/tutorial/on-page';

// 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page's on-page controls, the content script's very pill
// (launcher.ts in edge.ts) and Edit With AI (ai-edits.ts), in an open shadow root of the page's own (UI_CSS, as the page
// UI applies it), so the practice shows exactly what a job page does. Never the page UI itself (page-ui.ts, shadow.ts),
// which bring the DOM layer with them: only the plain-DOM modules, with this page's own wiring.
// - The pill's trusted click opens the practice panel (one that ends a drag does nothing); its hide menu only tells the
//   page, which says it would hide on a real job page. Moving it moves it for this page's life only.
// - Edit With AI's button opens its instruction box; Generate says Generating… and tells the page, which writes its
//   written sample and answers through setEditText: nothing is sent, no AI is asked.
// - Every control is laid out again on the next frame after a resize, a scroll anywhere, a change of targets, the pill
//   shown or hidden (the panel closing or opening moves the page's column), and a change of the page's or a target's size
//   (the banner growing, the person resizing the draft's box).

/** Builds the page's on-page controls on `doc` (module header). */
export function createTutorialOnPage(doc: Document): TutorialOnPage {
  const view = doc.defaultView;
  const host = doc.createElement('div');
  host.dataset.tutorialControls = '';
  for (const [name, value] of [['position', 'absolute'], ['top', '0'], ['left', '0'], ['width', '0'], ['height', '0'],
    ['z-index', '2147483647'], ['pointer-events', 'none']] as const) host.style.setProperty(name, value);
  const root = host.attachShadow({ mode: 'open' });
  applyStyles(root, UI_CSS);
  const layer = doc.createElement('div');
  layer.className = 'layer';
  const editLayer = doc.createElement('div');
  editLayer.className = 'ai-edits';

  const listeners = new Set<(event: TutorialEditEvent) => void>();
  const emit = (event: TutorialEditEvent) => {
    for (const listener of [...listeners]) listener(event);
  };
  let onOpen: (() => void) | null = null;
  const launcher = createLauncher(doc, () => {
    if (edge.endedDrag()) return;
    onOpen?.();
  }, { label: PAGE_COPY.sidebar.open });
  const edge = createEdge(doc, launcher.el, {
    placed: () => undefined,
    hide: () => {
      edge.closeMenu();
      emit({ kind: 'hide' });
    },
    act: (_control, action) => action(),
    controls: () => undefined,
  });
  edge.el.hidden = true;
  const edits = createAiEdits(doc, editLayer, (key) => {
    edits.openPrompt(key);
    schedule();
  }, () => undefined, (key) => {
    edits.promptSaid(key, PAGE_COPY.editingWithAi);
    emit({ kind: 'generate', key });
  });
  layer.append(editLayer, edge.el);
  root.append(layer);
  doc.documentElement.append(host);

  let frame: number | null = null;
  function layout(): void {
    frame = null;
    if (!edge.el.hidden) edge.layout();
    edits.render(host.getBoundingClientRect());
  }
  function schedule(): void {
    if (frame === null && view !== null) frame = view.requestAnimationFrame(layout);
  }
  const lifetime = new AbortController();
  view?.addEventListener('resize', schedule, { signal: lifetime.signal });
  doc.addEventListener('scroll', schedule, { capture: true, passive: true, signal: lifetime.signal });
  const Observer = view?.ResizeObserver;
  const sizes = Observer === undefined ? null : new Observer(() => schedule());
  const watchSizes = (targets: readonly Element[]) => {
    if (sizes === null) return;
    sizes.disconnect();
    if (doc.body !== null) sizes.observe(doc.body);
    for (const target of targets) sizes.observe(target);
  };
  watchSizes([]);

  return {
    showPill(open) {
      onOpen = open;
      if (!edge.el.hidden) return;
      edge.el.hidden = false;
      schedule();
    },
    hidePill() {
      if (edge.el.hidden) return;
      edge.closeMenu();
      edge.el.hidden = true;
      schedule();
    },
    pillElement: () => (edge.el.hidden ? null : launcher.el),
    setEditTargets(items) {
      edits.set(items.map((item) => ({ key: item.key, elements: [item.element] })));
      watchSizes(items.map((item) => item.element));
      schedule();
    },
    onEdit(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setEditText(key, said) {
      edits.promptSaid(key, said);
      schedule();
    },
    destroy() {
      lifetime.abort();
      sizes?.disconnect();
      if (frame !== null) view?.cancelAnimationFrame(frame);
      listeners.clear();
      edge.destroy();
      host.remove();
    },
  };
}
