var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SuccessFactorsOptionSession",
    () => SuccessFactorsOptionSession
  );
var _selectOptions = require("./select-options");
function getControlSignature(control) {
  let input = control;
  return JSON.stringify([
    input.value,
    input.disabled,
    input.readOnly,
    control.multiple,
    ...[
      "value", "role", "aria-label", "aria-owns", "aria-controls", "aria-busy", "aria-disabled",
      "aria-readonly", "title"
    ].map(attributeName => control.getAttribute(attributeName)),
    "SELECT" === control.tagName
      ? Array.from(control.options || [])
        .map(option => [
          option.textContent,
          option.value,
          option.disabled,
          option.selected,
          option.closest?.("optgroup")?.hasAttribute("disabled")
        ])
      : null
  ])
}
function getDependencyControls(form, scope, recordScopes) {
  return Array.from(form?.querySelectorAll(OPTION_CONTROL_SELECTOR) || [])
    .filter(control => !scope || scope.contains(control) || ![...recordScopes].some(recordScope => recordScope.contains(control)))
}
function captureOptionSnapshot(input, scope, recordScopes) {
  let ownerDocument = input.ownerDocument,
    form = input.closest?.("form"),
    owner = input.closest?.(".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions")
      || form,
    fieldContainer = input.closest?.(".sfCascadingPicklist, .RCMFormField") || input.parentElement,
    list = (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(input);
  return !ownerDocument
    || !form
    || !owner
    || !list
    || true !== input.isConnected
    || true !== form.isConnected
    || true !== owner.isConnected
    || true !== list.isConnected
    || input.disabled
    || input.readOnly
    || input.matches?.(":disabled")
    || "true" === input.getAttribute("aria-disabled")
    || "true" === input.getAttribute("aria-readonly")
    || [input, owner, fieldContainer, list].some(node => node?.getAttribute("aria-busy") === "true")
    ? null
    : {
      document: ownerDocument,
      href: ownerDocument.location?.href || "",
      language: ownerDocument.documentElement?.lang || "",
      form: form,
      owner: owner,
      parent: input.parentElement,
      scope: scope || null,
      scopeParent: scope?.parentElement || null,
      input: getControlSignature(input),
      list: list,
      dependencies: getDependencyControls(form, scope, recordScopes)
        .map(dependency => ({ node: dependency, signature: getControlSignature(dependency) })),
      items: (0, _selectOptions.getSuccessFactorsComboboxItems)(list)
        .map(item => ({
          node: item,
          signature: (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)
        }))
    }
}
function sameSignatures(previousEntries, nextEntries) {
  return previousEntries.length === nextEntries.length
    && previousEntries.every((entry, index) => entry.node === nextEntries[index].node && entry.signature === nextEntries[index].signature)
}
let OPTION_CONTROL_SELECTOR = 'select, input[role="combobox"], ui5-input-xweb-dynamic-content, ui5-combobox-xweb-dynamic-content, ui5-select-xweb-dynamic-content';
class SuccessFactorsOptionSession {
  constructor(performanceTracker) {
    this.performance = performanceTracker,
      this.entries = new WeakMap,
      this.recordScopes = new Set,
      this.generations = new Map,
      this.disposed = false,
      this.counts = { hits: 0, misses: 0, invalidations: 0, reads: 0 }
  }
  registerRecordScope(scope) {
    true === scope.isConnected && scope.closest?.("form") && this.recordScopes.add(scope)
  }
  insideRecord(node) {
    return [...this.recordScopes].some(recordScope => recordScope === node || recordScope.contains(node))
  }
  foreignVersion(form) {
    this.getGeneration(form);
    let maxVersion = 0;
    for (let[changedNode, version]of (form ? this.generations.get(form)?.changes : undefined) || [])
      this.insideRecord(changedNode) || (maxVersion = Math.max(maxVersion, version));
    return maxVersion
  }
  dependencyVersion(form, dependencies, input) {
    this.getGeneration(form);
    let nodeVersions = form ? this.generations.get(form)?.nodes : undefined;
    return dependencies
      .filter(dependency => dependency !== input)
      .map(dependencyNode => nodeVersions?.get(dependencyNode) || 0)
      .join(",")
  }
  getGeneration(root) {
    if (this.disposed) return -1;
    if (!root) return 0;
    let generation = this.generations.get(root);
    if (!generation) {
      let createdGeneration = {
          version: 0,
          changes: new Map,
          nodes: new WeakMap,
          observer: null,
          flush: () => {},
          dispose: () => {}
        },
        recordChanges = changedNodes => {
          if (changedNodes.length) {
            for (let changedNode of (createdGeneration.version++, changedNodes))
              createdGeneration.changes.set(changedNode, createdGeneration.version);
            for (let node of changedNodes)
              createdGeneration.nodes.set(node, (createdGeneration.nodes.get(node) || 0) + 1)
          }
        },
        handleControlEvent = event => {
          event.target?.matches?.(OPTION_CONTROL_SELECTOR) && recordChanges([event.target])
        },
        handleMutations = mutations => {
          let changed = [];
          for (let mutation of mutations)
            if ("attributes" === mutation.type) {
              let target = mutation.target;
              target.matches?.(OPTION_CONTROL_SELECTOR)
                && mutation.oldValue !== target.getAttribute(mutation.attributeName)
                && changed.push(target)
            } else
              for (let mutatedNode of [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)])
                mutatedNode.matches?.(OPTION_CONTROL_SELECTOR) && changed.push(mutatedNode),
                  changed.push(...Array.from(mutatedNode.querySelectorAll?.(OPTION_CONTROL_SELECTOR) || []));
          recordChanges(changed)
        };
      createdGeneration.observer = "function" == typeof MutationObserver ? new MutationObserver(handleMutations) : null,
        createdGeneration.observer?.observe(root, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeOldValue: true,
          attributeFilter: [
            "value", "title", "role", "disabled", "readonly", "aria-busy", "aria-disabled", "aria-readonly",
            "aria-owns", "aria-controls"
          ]
        }),
        root.addEventListener?.("input", handleControlEvent, true),
        root.addEventListener?.("change", handleControlEvent, true),
        createdGeneration.dispose = () => {
          createdGeneration.observer?.disconnect(),
            root.removeEventListener?.("input", handleControlEvent, true),
            root.removeEventListener?.("change", handleControlEvent, true)
        },
        createdGeneration.flush = () => handleMutations(createdGeneration.observer?.takeRecords() || []),
        this.generations.set(root, createdGeneration),
        generation = createdGeneration
    }
    return generation.flush(), generation.version
  }
  dispose() {
    for (let generation of (this.disposed = true, this.generations.values())) generation.dispose();
    this.generations.clear(),
      this.recordScopes.clear(),
      this.entries = new WeakMap
  }
  async read(input, loadOptions, recordScope) {
    let form = input.closest?.("form"),
      parent = input.parentElement,
      ownerDocument = input.ownerDocument,
      scope = recordScope
        && this.recordScopes.has(recordScope)
        && true === recordScope.isConnected
        && recordScope.ownerDocument === ownerDocument
        && recordScope.closest("form") === form
        && recordScope.contains(input)
        ? recordScope
        : undefined,
      generation = this.getGeneration(scope || form);
    this.getGeneration(form);
    let foreignVersion = scope && form ? this.foreignVersion(form) : 0,
      cached = this.entries.get(input),
      currentSnapshot = cached ? captureOptionSnapshot(input, scope, this.recordScopes) : null;
    if (cached
      && cached.generation === generation
      && cached.foreign === foreignVersion
      && currentSnapshot
      && cached.snapshot.document === currentSnapshot.document
      && cached.snapshot.href === currentSnapshot.href
      && cached.snapshot.language === currentSnapshot.language
      && cached.snapshot.form === currentSnapshot.form
      && cached.snapshot.owner === currentSnapshot.owner
      && cached.snapshot.parent === currentSnapshot.parent
      && cached.snapshot.scope === currentSnapshot.scope
      && cached.snapshot.scopeParent === currentSnapshot.scopeParent
      && cached.snapshot.input === currentSnapshot.input
      && cached.snapshot.list === currentSnapshot.list
      && sameSignatures(cached.snapshot.dependencies, currentSnapshot.dependencies)
      && sameSignatures(cached.snapshot.items, currentSnapshot.items))
      return this.counts.hits++, [...cached.options];
    cached && (this.counts.invalidations++, this.entries.delete(input)),
      this.counts.misses++;
    let inputSignature = getControlSignature(input),
      dependencies = getDependencyControls(form, scope, this.recordScopes),
      dependencySignatures = dependencies.map(dependency => ({ node: dependency, signature: getControlSignature(dependency) })),
      dependencyVersion = this.dependencyVersion(form, dependencies, input),
      options = await (this.performance ? this.performance.measure("options", loadOptions) : loadOptions());
    this.counts.reads++;
    let snapshot = captureOptionSnapshot(input, scope, this.recordScopes);
    return options.length
      && snapshot
      && input.closest?.("form") === form
      && input.parentElement === parent
      && input.ownerDocument === ownerDocument
      && inputSignature === snapshot.input
      && sameSignatures(dependencySignatures, snapshot.dependencies)
      && dependencyVersion === this.dependencyVersion(form, dependencies, input)
      && options.length === snapshot.items.length
      && options.every((option, index) => option === snapshot.items[index].signature)
      && this.entries.set(input, {
        snapshot: snapshot,
        options: [...options],
        generation: this.getGeneration(scope || form),
        foreign: scope && form ? this.foreignVersion(form) : 0
      }),
      options
  }
}
