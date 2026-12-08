import { writable, derived } from "svelte/store";
import type { Writable, Readable } from "svelte/store";
import type { IStoreManager, FoundryDocument } from "./IStoreManager";

/**
 * StoreManager - Bridges Foundry VTT documents with Svelte reactive stores
 *
 * This is a true singleton class that manages the lifecycle of Svelte stores for ALL documents
 * in the game. It uses reference counting per document to ensure efficient resource management
 * and prevent memory leaks from hook registrations.
 *
 * Key features:
 * - Bidirectional data synchronization (Foundry ↔ Svelte)
 * - Automatic hook registration and cleanup per document
 * - Muting mechanism to prevent circular update loops
 * - Support for multiple store types (RW, RO, Derived, Shallow, Flag)
 * - Reference counting per document
 * - Single instance for the entire game
 */
export class StoreManager implements IStoreManager {
  static #instance: StoreManager | null = null;

  // Reference counting per document
  #documentSubscribers = new Map<string, number>();

  // Store maps keyed by `${uuid}:${path}` or `${uuid}:${storeName}`
  #rwStores = new Map<string, Writable<any>>();
  #roStores = new Map<string, Writable<any>>();
  #shallowStores = new Map<string, Writable<any>>();
  #flagStores = new Map<string, Writable<any>>();
  #simpleStatSumStores = new Map<string, Readable<number>>();

  // Hook disposers per document
  #hookDisposers = new Map<string, Array<{ event: string; id: number }>>();

  // Muted paths per document
  #mutedPaths = new Set<string>();

  /**
   * Private constructor - use Instance static getter instead
   */
  private constructor() {}

  /**
   * Gets the singleton instance of StoreManager
   */
  static get Instance(): StoreManager {
    if (!StoreManager.#instance) {
      StoreManager.#instance = new StoreManager();
    }
    return StoreManager.#instance;
  }

  // IStoreManager compatibility - not used in true singleton pattern
  get document(): FoundryDocument {
    throw new Error("document getter not applicable for singleton StoreManager. Pass document to methods instead.");
  }

  /**
   * Subscribes to store management for the given document.
   * Increments reference count and registers hooks on first subscription.
   *
   * @param document - The Foundry document to manage
   */
  Subscribe(document: FoundryDocument): void {
    const docId = document.uuid;

    const currentCount = this.#documentSubscribers.get(docId) || 0;
    this.#documentSubscribers.set(docId, currentCount + 1);

    // Register hooks on first subscription
    if (currentCount === 0) {
      this.#registerHooks(document);
    }
  }

  /**
   * Unsubscribes from store management for the given document.
   * Decrements reference count and cleans up resources when it reaches zero.
   *
   * @param document - The document to unsubscribe from
   */
  Unsubscribe(document: FoundryDocument): void {
    const docId = document.uuid;
    const currentCount = this.#documentSubscribers.get(docId) || 0;

    if (currentCount <= 0) {
      console.warn(`No subscriptions found for document ${docId}`);
      return;
    }

    const newCount = currentCount - 1;
    this.#documentSubscribers.set(docId, newCount);

    if (newCount === 0) {
      this.#cleanup(document);
      this.#documentSubscribers.delete(docId);
    }
  }

  /**
   * Registers Foundry hooks for document updates
   */
  #registerHooks(document: FoundryDocument): void {
    const docId = document.uuid;
    const docType = document.documentName;
    const hooks: Array<{ event: string; id: number }> = [];

    // Matched by .id, not .uuid: a sheet opened via a token on the canvas can
    // receive an actor reference whose .uuid is scene/token-scoped
    // (Scene.X.Token.Y.Actor.Z), while Foundry's updateActor/actorSystemRecalculated
    // hooks always fire with the canonical actor document (.uuid === "Actor.Z").
    // Matching on .uuid there silently never matches, so external writes never
    // reach this document's stores even though they land in the database fine.
    // .id is the same in both cases since it's the document's own _id.
    const updateEvent = `update${docType}`;
    const updateHookId = Hooks.on(updateEvent, (doc: any, changes: any) => {
      if (doc.id !== document.id) return;
      this.#handleDocumentUpdate(document, changes, doc);
    });
    hooks.push({ event: updateEvent, id: updateHookId });

    for (const effectEvent of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
      // Deferred to a microtask: this hook fires *before* Foundry bubbles the
      // change up to the owning actor's _onUpdateDescendantDocuments, which is
      // what actually calls actor.reset()/prepareDerivedData(). Reading
      // freshDoc synchronously here would see pre-recalculation values (e.g. a
      // transfer effect's contribution to system.attributes.essence.mod).
      // That bubble-and-reset happens later in the same synchronous flow, so
      // queueMicrotask is enough to land after it without a visible delay.
      const effectHookId = Hooks.on(effectEvent, (effect: any) => {
        queueMicrotask(() => {
          const freshDoc = this.#affectedDocumentFromEffect(document, effect);
          if (!freshDoc) return;
          this.#handleDocumentUpdate(document, {}, freshDoc);
        });
      });
      hooks.push({ event: effectEvent, id: effectHookId });
    }

    // Hook for custom recalculation events (for actors)
    if (docType === "Actor") {
      const recalcEvent = "actorSystemRecalculated";
      const recalcHookId = Hooks.on(recalcEvent, (doc: any) => {
        if (doc.id !== document.id) return;
        this.#handleDocumentUpdate(document, {}, doc);
      });
      hooks.push({ event: recalcEvent, id: recalcHookId });
    }

    this.#hookDisposers.set(docId, hooks);
  }

  #affectedDocumentFromEffect(document: FoundryDocument, effect: any): FoundryDocument | null {
    const parent = effect?.parent;
    if (!parent) return null;

    if (parent.id === document.id && parent.documentName === document.documentName) {
      return parent;
    }

    const owningDocument = parent.parent;
    if (owningDocument?.id === document.id && owningDocument.documentName === document.documentName) {
      return owningDocument;
    }

    return null;
  }

  /**
   * Handles document update events from Foundry
   * @param document - The originally-subscribed document reference. Its
   *   .uuid is used for store-key matching (stable, since GetRWStore/etc
   *   registered keys against this same reference).
   * @param _changes - The changes object from Foundry's update hook (unused but kept for hook signature)
   * @param freshDoc - The document instance Foundry's hook actually fired
   *   with. Live testing showed this can be a DIFFERENT object instance than
   *   `document` even when they represent the same logical actor (e.g. a
   *   sheet opened via a token vs. a write issued through
   *   game.actors.get(id)) — reading values off the stale `document`
   *   reference silently showed pre-update data even though the fresh one,
   *   and the database, were already correct. Values are always read from
   *   `freshDoc`; only key-matching uses `document`.
   */
  #handleDocumentUpdate(document: FoundryDocument, _changes: object, freshDoc: FoundryDocument = document): void {
    const docId = document.uuid;

    // Update all read-write stores for this document
    for (const [key, store] of this.#rwStores) {
      if (!key.startsWith(`${docId}:`)) continue;
      if (this.#mutedPaths.has(key)) continue;

      const path = key.substring(docId.length + 1);
      const value = this.#getValueAtPath(freshDoc, path);
      if (value !== undefined) {
        this.#mutedPaths.add(key);
        store.set(this.#cloneIfNeeded(value));
        this.#mutedPaths.delete(key);
      }
    }

    // Update all read-only stores for this document
    for (const [key, store] of this.#roStores) {
      if (!key.startsWith(`${docId}:`)) continue;

      const path = key.substring(docId.length + 1);
      const value = this.#getValueAtPath(freshDoc, path);
      if (value !== undefined) {
        store.set(this.#cloneIfNeeded(value));
      }
    }

    // Update flag stores for this document
    for (const [key, store] of this.#flagStores) {
      if (!key.startsWith(`${docId}:`)) continue;

      const flagName = key.substring(docId.length + 1);
      const value = freshDoc.getFlag("sr3e", flagName);
      if (value !== undefined) {
        store.set(value);
      }
    }
  }

  /**
   * Cleans up all hooks and resources for a document
   */
  #cleanup(document: FoundryDocument): void {
    const docId = document.uuid;

    // Unregister all hooks for this document
    const hooks = this.#hookDisposers.get(docId);
    if (hooks) {
      for (const { event, id } of hooks) {
        Hooks.off(event, id);
      }
      this.#hookDisposers.delete(docId);
    }

    // Clear all stores for this document
    for (const key of this.#rwStores.keys()) {
      if (key.startsWith(`${docId}:`)) {
        this.#rwStores.delete(key);
      }
    }
    for (const key of this.#roStores.keys()) {
      if (key.startsWith(`${docId}:`)) {
        this.#roStores.delete(key);
      }
    }
    for (const key of this.#shallowStores.keys()) {
      if (key.startsWith(`${docId}:`)) {
        this.#shallowStores.delete(key);
      }
    }
    for (const key of this.#flagStores.keys()) {
      if (key.startsWith(`${docId}:`)) {
        this.#flagStores.delete(key);
      }
    }
    for (const key of this.#simpleStatSumStores.keys()) {
      if (key.startsWith(`${docId}:`)) {
        this.#simpleStatSumStores.delete(key);
      }
    }

    // Clear muted paths for this document
    for (const mutedPath of this.#mutedPaths) {
      if (mutedPath.startsWith(`${docId}:`)) {
        this.#mutedPaths.delete(mutedPath);
      }
    }
  }

  /**
   * Gets a value from the document at the specified path
   * @param document - The document to retrieve from
   * @param path - The path to retrieve (e.g., "system.attributes.body")
   * @returns The value at the path
   */
  #getValueAtPath(document: FoundryDocument, path: string): any {
    return foundry.utils.getProperty(document, path);
  }

  /**
   * Clones objects and arrays to trigger Svelte reactivity
   * @param value - The value to clone
   * @returns Cloned value if object/array, original value otherwise
   */
  #cloneIfNeeded(value: any): any {
    if (value === null || value === undefined) return value;
    if (typeof value === "object") {
      return Array.isArray(value) ? [...value] : { ...value };
    }
    return value;
  }

  /**
   * Normalizes a data path by prepending "system." if not a root path
   * @param dataPath - The path to normalize
   * @param isRoot - Whether this is a root path
   * @returns The normalized path
   */
  #normalizePath(dataPath: string, isRoot: boolean = false): string {
    return isRoot ? dataPath : `system.${dataPath}`;
  }

  /**
   * Creates or retrieves a read-write store with bidirectional synchronization.
   * @see IStoreManager.GetRWStore for the full contract and usage example.
   */
  GetRWStore<T>(document: FoundryDocument, dataPath: string, isRoot: boolean = false): Writable<T> {
    const docId = document.uuid;
    const fullPath = this.#normalizePath(dataPath, isRoot);
    const key = `${docId}:${fullPath}`;

    if (this.#rwStores.has(key)) {
      return this.#rwStores.get(key)!;
    }

    const initialValue = this.#cloneIfNeeded(this.#getValueAtPath(document, fullPath));
    const store = writable<T>(initialValue);

    // Subscribe to store changes and sync to document
    store.subscribe((value) => {
      if (this.#mutedPaths.has(key)) return;

      const currentValue = this.#getValueAtPath(document, fullPath);

      // Skip if value hasn't changed
      if (JSON.stringify(currentValue) === JSON.stringify(value)) return;

      // Mute this path to prevent circular updates
      this.#mutedPaths.add(key);

      // Update the document
      document.update({ [fullPath]: value }, { render: false }).finally(() => {
        // Unmute after a short delay
        setTimeout(() => {
          this.#mutedPaths.delete(key);
        }, 50);
      });
    });

    this.#rwStores.set(key, store);
    return store;
  }

  /**
   * Creates or retrieves a read-only store. Internally backed by a writable so
   * #handleDocumentUpdate can push fresh values in; only `.subscribe` is exposed.
   * @see IStoreManager.GetROStore for the full contract and usage example.
   */
  GetROStore<T>(document: FoundryDocument, dataPath: string, isRoot: boolean = false): Readable<T> {
    const docId = document.uuid;
    const fullPath = this.#normalizePath(dataPath, isRoot);
    const key = `${docId}:${fullPath}`;

    if (this.#roStores.has(key)) {
      return this.#roStores.get(key)!;
    }

    const initialValue = this.#cloneIfNeeded(this.#getValueAtPath(document, fullPath));
    const store = writable<T>(initialValue);

    this.#roStores.set(key, store);
    return { subscribe: store.subscribe };
  }

  /**
   * Creates or retrieves a cached derived store that sums the `.value` and `.mod` fields
   * of a SimpleStat at the given logical data path.
   *
   * @param document - The Foundry document to read from
   * @param dataPath - The logical path to the SimpleStat (e.g., "attributes.body").
   *   The method internally reads `${dataPath}.value` and `${dataPath}.mod` — NOT `.modifier`.
   * @returns A readable store containing the sum of value + mod
   * @see IStoreManager.GetSimpleStatROStore for the full contract and usage example.
   */
  GetSimpleStatROStore(document: FoundryDocument, dataPath: string): Readable<number> {
    const key = `${document.uuid}:sum:${dataPath}`;

    if (this.#simpleStatSumStores.has(key)) {
      return this.#simpleStatSumStores.get(key)!;
    }

    const valueStore = this.GetRWStore<number>(document, `${dataPath}.value`);
    const modStore = this.GetRWStore<number>(document, `${dataPath}.mod`);
    const sumStore = derived([valueStore, modStore], ([$v, $m]) => ($v || 0) + ($m || 0));

    this.#simpleStatSumStores.set(key, sumStore);
    return sumStore;
  }

  /**
   * Creates or retrieves a shallow (non-persistent) store.
   * @see IStoreManager.GetShallowStore for the full contract and usage example.
   */
  GetShallowStore<T>(document: FoundryDocument, storeName: string, initialValue: T): Writable<T> {
    const key = `${document.uuid}:${storeName}`;

    if (this.#shallowStores.has(key)) {
      return this.#shallowStores.get(key)!;
    }

    const store = writable<T>(initialValue);
    this.#shallowStores.set(key, store);
    return store;
  }

  /**
   * Creates or retrieves a flag store that persists to Foundry's flag system.
   * Writes via `document.update({ "flags.sr3e.<flagName>": value }, { render: false })`,
   * not `document.setFlag()`.
   * @see IStoreManager.GetFlagStore for the full contract and usage example.
   */
  GetFlagStore<T>(document: FoundryDocument, flagName: string, initialValue: T): Writable<T> {
    const key = `${document.uuid}:${flagName}`;

    if (this.#flagStores.has(key)) {
      return this.#flagStores.get(key)!;
    }

    // A missing flag counts as the initial value, so reading a flag never writes to the document.
    const savedValue = (): T => {
      const flag = document.getFlag("sr3e", flagName);
      return flag !== undefined ? flag : initialValue;
    };
    const store = writable<T>(savedValue());

    // Subscribe to store changes and sync to flags (render:false prevents full sheet remount)
    store.subscribe((value) => {
      // Skip if value hasn't changed
      if (JSON.stringify(savedValue()) === JSON.stringify(value)) return;

      // Update the flag without triggering a sheet re-render — Svelte stores handle reactivity
      (document as any).update({ [`flags.sr3e.${flagName}`]: value }, { render: false });
    });

    this.#flagStores.set(key, store);
    return store;
  }
}

export default StoreManager;
