import { getSuccessFactorsOwnedComboboxList, getSuccessFactorsComboboxItems, getSuccessFactorsComboboxOptionText } from "./select-options";
import { OPTION_CONTROL_SELECTOR } from "../../constants/sites/successfactors";
function getControlSignature(control) {
  const input = control;
  return JSON.stringify([input.value, input.disabled, input.readOnly, control.multiple, ...["value", "role", "aria-label", "aria-owns", "aria-controls", "aria-busy", "aria-disabled", "aria-readonly", "title"].map(attributeName => control.getAttribute(attributeName)), control.tagName === "SELECT" ? Array.from(control.options || []).map(option => [option.textContent, option.value, option.disabled, option.selected, option.closest?.("optgroup")?.hasAttribute("disabled")]) : null]);
}
function getDependencyControls(form, scope, recordScopes) {
  return Array.from(form?.querySelectorAll(OPTION_CONTROL_SELECTOR) || []).filter(control => !scope || scope.contains(control) || ![...recordScopes].some(recordScope => recordScope.contains(control)));
}
function captureOptionSnapshot(input, scope, recordScopes) {
  const ownerDocument = input.ownerDocument;
  const form = input.closest?.("form");
  const owner = input.closest?.(".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions") || form;
  const fieldContainer = input.closest?.(".sfCascadingPicklist, .RCMFormField") || input.parentElement;
  const list = getSuccessFactorsOwnedComboboxList(input);
  return !ownerDocument || !form || !owner || !list || input.isConnected !== true || form.isConnected !== true || owner.isConnected !== true || list.isConnected !== true || input.disabled || input.readOnly || input.matches?.(":disabled") || input.getAttribute("aria-disabled") === "true" || input.getAttribute("aria-readonly") === "true" || [input, owner, fieldContainer, list].some(node => node?.getAttribute("aria-busy") === "true") ? null : {
    document: ownerDocument,
    href: ownerDocument.location?.href || "",
    language: ownerDocument.documentElement?.lang || "",
    form,
    owner,
    parent: input.parentElement,
    scope: scope || null,
    scopeParent: scope?.parentElement || null,
    input: getControlSignature(input),
    list,
    dependencies: getDependencyControls(form, scope, recordScopes).map(dependency => ({
      node: dependency,
      signature: getControlSignature(dependency)
    })),
    items: getSuccessFactorsComboboxItems(list).map(item => ({
      node: item,
      signature: getSuccessFactorsComboboxOptionText(item)
    }))
  };
}
function sameSignatures(previousEntries, nextEntries) {
  return previousEntries.length === nextEntries.length && previousEntries.every((entry, index) => entry.node === nextEntries[index].node && entry.signature === nextEntries[index].signature);
}
export class SuccessFactorsOptionSession {
  declare counts: any;
  declare disposed: any;
  declare entries: any;
  declare generations: any;
  declare performance: any;
  declare recordScopes: any;
  constructor(performanceTracker) {
    this.performance = performanceTracker;
    this.entries = new WeakMap();
    this.recordScopes = new Set();
    this.generations = new Map();
    this.disposed = false;
    this.counts = {
      hits: 0,
      misses: 0,
      invalidations: 0,
      reads: 0
    };
  }
  registerRecordScope(scope) {
    if (scope.isConnected === true && scope.closest?.("form")) this.recordScopes.add(scope);
  }
  insideRecord(node) {
    return [...this.recordScopes].some(recordScope => recordScope === node || recordScope.contains(node));
  }
  foreignVersion(form) {
    this.getGeneration(form);
    let maxVersion = 0;
    for (const [changedNode, version] of (form ? this.generations.get(form)?.changes : undefined) || []) if (!this.insideRecord(changedNode)) maxVersion = Math.max(maxVersion, version);
    return maxVersion;
  }
  dependencyVersion(form, dependencies, input) {
    this.getGeneration(form);
    const nodeVersions = form ? this.generations.get(form)?.nodes : undefined;
    return dependencies.filter(dependency => dependency !== input).map(dependencyNode => nodeVersions?.get(dependencyNode) || 0).join(",");
  }
  getGeneration(root) {
    if (this.disposed) return -1;
    if (!root) return 0;
    let generation = this.generations.get(root);
    if (!generation) {
      const createdGeneration = {
        version: 0,
        changes: new Map(),
        nodes: new WeakMap(),
        observer: null,
        flush: () => {},
        dispose: () => {}
      };
      const recordChanges = changedNodes => {
        if (changedNodes.length) {
          for (const changedNode of (createdGeneration.version++, changedNodes)) createdGeneration.changes.set(changedNode, createdGeneration.version);
          for (const node of changedNodes) createdGeneration.nodes.set(node, (createdGeneration.nodes.get(node) || 0) + 1);
        }
      };
      const handleControlEvent = event => {
        if (event.target?.matches?.(OPTION_CONTROL_SELECTOR)) recordChanges([event.target]);
      };
      const handleMutations = mutations => {
        const changed = [];
        for (const mutation of mutations) if (mutation.type === "attributes") {
          const target = mutation.target;
          if (target.matches?.(OPTION_CONTROL_SELECTOR) && mutation.oldValue !== target.getAttribute(mutation.attributeName)) changed.push(target);
        } else for (const mutatedNode of [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)]) {
          if (mutatedNode.matches?.(OPTION_CONTROL_SELECTOR)) changed.push(mutatedNode);
          changed.push(...Array.from(mutatedNode.querySelectorAll?.(OPTION_CONTROL_SELECTOR) || []));
        }
        recordChanges(changed);
      };
      createdGeneration.observer = typeof MutationObserver === "function" ? new MutationObserver(handleMutations) : null;
      createdGeneration.observer?.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["value", "title", "role", "disabled", "readonly", "aria-busy", "aria-disabled", "aria-readonly", "aria-owns", "aria-controls"]
      });
      root.addEventListener?.("input", handleControlEvent, true);
      root.addEventListener?.("change", handleControlEvent, true);
      createdGeneration.dispose = () => {
        createdGeneration.observer?.disconnect();
        root.removeEventListener?.("input", handleControlEvent, true);
        root.removeEventListener?.("change", handleControlEvent, true);
      };
      createdGeneration.flush = () => handleMutations(createdGeneration.observer?.takeRecords() || []);
      this.generations.set(root, createdGeneration);
      generation = createdGeneration;
    }
    generation.flush();
    return generation.version;
  }
  dispose() {
    for (const generation of (this.disposed = true, this.generations.values())) generation.dispose();
    this.generations.clear();
    this.recordScopes.clear();
    this.entries = new WeakMap();
  }
  async read(input, loadOptions, recordScope) {
    const form = input.closest?.("form");
    const parent = input.parentElement;
    const ownerDocument = input.ownerDocument;
    const scope = recordScope && this.recordScopes.has(recordScope) && recordScope.isConnected === true && recordScope.ownerDocument === ownerDocument && recordScope.closest("form") === form && recordScope.contains(input) ? recordScope : undefined;
    const generation = this.getGeneration(scope || form);
    this.getGeneration(form);
    const foreignVersion = scope && form ? this.foreignVersion(form) : 0;
    const cached = this.entries.get(input);
    const currentSnapshot = cached ? captureOptionSnapshot(input, scope, this.recordScopes) : null;
    if (cached && cached.generation === generation && cached.foreign === foreignVersion && currentSnapshot && cached.snapshot.document === currentSnapshot.document && cached.snapshot.href === currentSnapshot.href && cached.snapshot.language === currentSnapshot.language && cached.snapshot.form === currentSnapshot.form && cached.snapshot.owner === currentSnapshot.owner && cached.snapshot.parent === currentSnapshot.parent && cached.snapshot.scope === currentSnapshot.scope && cached.snapshot.scopeParent === currentSnapshot.scopeParent && cached.snapshot.input === currentSnapshot.input && cached.snapshot.list === currentSnapshot.list && sameSignatures(cached.snapshot.dependencies, currentSnapshot.dependencies) && sameSignatures(cached.snapshot.items, currentSnapshot.items)) {
      this.counts.hits++;
      return [...cached.options];
    }
    if (cached) {
      this.counts.invalidations++;
      this.entries.delete(input);
    }
    this.counts.misses++;
    const inputSignature = getControlSignature(input);
    const dependencies = getDependencyControls(form, scope, this.recordScopes);
    const dependencySignatures = dependencies.map(dependency => ({
      node: dependency,
      signature: getControlSignature(dependency)
    }));
    const dependencyVersion = this.dependencyVersion(form, dependencies, input);
    const options = await (this.performance ? this.performance.measure("options", loadOptions) : loadOptions());
    this.counts.reads++;
    const snapshot = captureOptionSnapshot(input, scope, this.recordScopes);
    if (options.length && snapshot && input.closest?.("form") === form && input.parentElement === parent && input.ownerDocument === ownerDocument && inputSignature === snapshot.input && sameSignatures(dependencySignatures, snapshot.dependencies) && dependencyVersion === this.dependencyVersion(form, dependencies, input) && options.length === snapshot.items.length && options.every((option, index) => option === snapshot.items[index].signature)) this.entries.set(input, {
      snapshot,
      options: [...options],
      generation: this.getGeneration(scope || form),
      foreign: scope && form ? this.foreignVersion(form) : 0
    });
    return options;
  }
}
