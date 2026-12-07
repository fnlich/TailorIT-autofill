/*
 * 2026-12-06 (the owner: "all dialog will be shown on middle of page (not middle of extension position)", with
 * Jobright's "Your Autofill information" centred over the job page): every dialog of the panel's (the Autofill
 * Information dialog, the template list, the confirms and errors) is a native modal <dialog> (showModal: the top
 * layer). In the sidebar on the page it is centred over the whole page, the page behind it dimmed and inert, never
 * inside the sidebar's column; in Chrome's side panel (an extension page beside the tab, which can draw on nothing
 * outside itself) it is centred over the side panel.
 * - The <dialog> is a transparent layer as large as the window: the dimmed scrim (a click on it closes the dialog) and
 *   the box, centred. It is the dialog for assistive technology (its role and its name, `aria-labelledby`); the box
 *   holds the controls.
 * - Escape is the box's own handler's (each dialog's), and the dialog's own cancel (Escape where the box has no focus)
 *   asks onClose, never the browser's closing, so React stays the one that closes it.
 * - Focus: wherever it was before the dialog opened, it goes back there as the dialog closes (the dialog's own
 *   restoring, and ours where the document's focus left the page's UI).
 * - The box carries `data-dialog-box` and its scrolling part `data-dialog-body`: the sidebar's click guard
 *   (content/ui/sidebar.ts) judges a click inside the dialog by that box's own visibility and place, as it judges the
 *   sidebar's, since the sidebar behind the dialog is not what the person sees then.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** The element that has the focus, through open shadow roots and our own closed one (the root the dialog is in). */
function focusedIn(root: Node): HTMLElement | null {
  const start = (root as Document | ShadowRoot).activeElement ?? null;
  let at = start;
  while (at?.shadowRoot?.activeElement != null) at = at.shadowRoot.activeElement;
  return at as HTMLElement | null;
}

/** A dialog of the panel's (module header): `className` adds to the layer's, `data-*` go on it. */
export function ModalLayer({ className, label, role = 'dialog', onClose, children, ...data }: {
  className?: string;
  /** The id of the dialog's title (its name). */
  label: string;
  role?: 'dialog' | 'alertdialog';
  onClose(): void;
  children: ReactNode;
} & { [attribute: `data-${string}`]: string | undefined }) {
  const layer = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  useLayoutEffect(() => {
    const node = layer.current;
    if (node === null) return undefined;
    const before = focusedIn(node.getRootNode());
    if (!node.open) {
      try {
        node.showModal();
      } catch {
        // A document that refuses a modal (not shown, say): the layer open in place, over what holds it.
        node.setAttribute('open', '');
      }
    }
    return () => {
      if (node.open) node.close();
      if (before?.isConnected === true && focusedIn(node.getRootNode()) !== before) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={layer} className={className === undefined ? 'tia-modal' : `tia-modal ${className}`}
      role={role === 'alertdialog' ? role : undefined} aria-labelledby={label} {...data} onCancel={(event) => {
        event.preventDefault();
        close.current();
      }}>
      <div className="tia-modal__scrim" aria-hidden="true" data-modal-scrim="" onClick={() => close.current()} />
      {children}
    </dialog>
  );
}
