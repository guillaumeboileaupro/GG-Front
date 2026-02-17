import { Injectable, computed, signal } from "@angular/core";
import { Decision, HistoryEntry, ImageItem, TriageState } from "./image-triage.types";
import { ImageTriageStorageService } from "./image-triage.storage.service";

const EMPTY_STATE: TriageState = {
  images: [],
  currentIndex: 0,
  keptItems: [],
  trashedItems: [],
  history: []
};

@Injectable({ providedIn: "root" })
export class ImageTriageStoreService {
  private readonly stateSignal = signal<TriageState>(EMPTY_STATE);

  readonly state = this.stateSignal.asReadonly();
  readonly images = computed(() => this.stateSignal().images);
  readonly currentIndex = computed(() => this.stateSignal().currentIndex);
  readonly currentItem = computed(() => {
    const state = this.stateSignal();
    return state.images[state.currentIndex] || null;
  });
  readonly keptItems = computed(() => this.stateSignal().keptItems);
  readonly trashedItems = computed(() => this.stateSignal().trashedItems);
  readonly history = computed(() => this.stateSignal().history);
  readonly recentHistory = computed(() => [...this.stateSignal().history].slice(-10).reverse());
  readonly isFinished = computed(() => {
    const state = this.stateSignal();
    return state.currentIndex >= state.images.length && state.images.length > 0;
  });

  constructor(private storage: ImageTriageStorageService) {
    const persisted = this.storage.load();
    if (persisted) {
      this.stateSignal.set(this.normalizeState(persisted));
    }
  }

  initializeImages(images: ImageItem[]) {
    if (!images.length) return;
    const current = this.stateSignal();
    if (current.images.length > 0) {
      return;
    }
    this.commit({
      images: [...images],
      currentIndex: 0,
      keptItems: [],
      trashedItems: [],
      history: []
    });
  }

  applyDecision(decision: Decision) {
    const state = this.stateSignal();
    const item = state.images[state.currentIndex];
    if (!item) return;

    const historyEntry: HistoryEntry = {
      id: item.id,
      filename: item.filename,
      decision,
      ts: new Date().toISOString()
    };

    const keptItems = decision === "KEEP" ? this.appendUnique(state.keptItems, item) : state.keptItems;
    const trashedItems = decision === "TRASH" ? this.appendUnique(state.trashedItems, item) : state.trashedItems;

    this.commit({
      ...state,
      keptItems,
      trashedItems,
      currentIndex: state.currentIndex + 1,
      history: [...state.history, historyEntry]
    });
  }

  undoLastDecision() {
    const state = this.stateSignal();
    if (!state.history.length) return;

    const last = state.history[state.history.length - 1];
    const keptItems = state.keptItems.filter((item) => item.id !== last.id);
    const trashedItems = state.trashedItems.filter((item) => item.id !== last.id);

    this.commit({
      ...state,
      currentIndex: Math.max(0, state.currentIndex - 1),
      keptItems,
      trashedItems,
      history: state.history.slice(0, -1)
    });
  }

  clearTrash() {
    const state = this.stateSignal();
    this.commit({
      ...state,
      trashedItems: []
    });
  }

  restoreFromTrash(imageId: string) {
    const state = this.stateSignal();
    const found = state.trashedItems.find((item) => item.id === imageId);
    if (!found) return;
    this.commit({
      ...state,
      keptItems: this.appendUnique(state.keptItems, found),
      trashedItems: state.trashedItems.filter((item) => item.id !== imageId),
      history: [
        ...state.history,
        {
          id: found.id,
          filename: found.filename,
          decision: "KEEP",
          ts: new Date().toISOString()
        }
      ]
    });
  }

  keepInTrash(imageId: string) {
    const state = this.stateSignal();
    const found = state.trashedItems.find((item) => item.id === imageId);
    if (!found) return;
    this.commit({
      ...state,
      history: [
        ...state.history,
        {
          id: found.id,
          filename: found.filename,
          decision: "TRASH",
          ts: new Date().toISOString()
        }
      ]
    });
  }

  restart() {
    const state = this.stateSignal();
    this.commit({
      ...state,
      currentIndex: 0,
      keptItems: [],
      trashedItems: [],
      history: []
    });
  }

  exportPayload() {
    const state = this.stateSignal();
    return {
      exportedAt: new Date().toISOString(),
      total: state.images.length,
      kept: state.keptItems,
      trashed: state.trashedItems,
      history: state.history
    };
  }

  private appendUnique(list: ImageItem[], next: ImageItem): ImageItem[] {
    if (list.some((item) => item.id === next.id)) return list;
    return [...list, next];
  }

  private normalizeState(state: TriageState): TriageState {
    return {
      images: Array.isArray(state.images) ? state.images : [],
      currentIndex: Number.isFinite(state.currentIndex) ? Math.max(0, state.currentIndex) : 0,
      keptItems: Array.isArray(state.keptItems) ? state.keptItems : [],
      trashedItems: Array.isArray(state.trashedItems) ? state.trashedItems : [],
      history: Array.isArray(state.history) ? state.history : []
    };
  }

  private commit(next: TriageState) {
    this.stateSignal.set(next);
    this.storage.save(next);
  }
}
