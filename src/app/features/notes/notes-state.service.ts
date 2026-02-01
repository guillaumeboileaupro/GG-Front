import { Injectable } from "@angular/core";
import { BehaviorSubject, Subject, firstValueFrom } from "rxjs";
import { debounceTime } from "rxjs/operators";
import { NotesApiService } from "./notes-api.service";
import { UpdateNoteBlockRequestDto, UpdateNotePageRequestDto, ReorderBlocksRequestDto } from "personal-cloud-shared";

export type NotesViewState = {
  state: "active" | "archived" | "trash";
  parentId?: string | null;
  q?: string;
  sort?: "updatedAt" | "title";
};

export type SaveStatus = "idle" | "saving" | "saved" | "error";

type PendingMutation =
  | { type: "page"; id: string; patch: UpdateNotePageRequestDto }
  | { type: "block"; id: string; patch: UpdateNoteBlockRequestDto }
  | { type: "reorder"; payload: ReorderBlocksRequestDto };

@Injectable({ providedIn: "root" })
export class NotesStateService {
  readonly view$ = new BehaviorSubject<NotesViewState>({ state: "active", sort: "updatedAt" });
  readonly selectedPageId$ = new BehaviorSubject<string | null>(null);
  readonly saveState$ = new BehaviorSubject<SaveStatus>("idle");

  private queue: PendingMutation[] = [];
  private flush$ = new Subject<void>();
  private flushing = false;

  constructor(private api: NotesApiService) {
    this.flush$.pipe(debounceTime(600)).subscribe(() => {
      this.flushQueue();
    });
  }

  setView(next: NotesViewState) {
    this.view$.next(next);
  }

  selectPage(id: string | null) {
    this.selectedPageId$.next(id);
  }

  queuePagePatch(id: string, patch: UpdateNotePageRequestDto) {
    this.queue.push({ type: "page", id, patch });
    this.saveState$.next("saving");
    this.flush$.next();
  }

  queueBlockPatch(id: string, patch: UpdateNoteBlockRequestDto) {
    this.queue.push({ type: "block", id, patch });
    this.saveState$.next("saving");
    this.flush$.next();
  }

  queueReorder(payload: ReorderBlocksRequestDto) {
    this.queue.push({ type: "reorder", payload });
    this.saveState$.next("saving");
    this.flush$.next();
  }

  retry() {
    if (!this.queue.length) return;
    this.saveState$.next("saving");
    this.flushQueue();
  }

  flushNow() {
    if (!this.queue.length) return;
    this.saveState$.next("saving");
    this.flushQueue();
  }

  private async flushQueue() {
    if (this.flushing || this.queue.length === 0) {
      if (this.queue.length === 0) this.saveState$.next("saved");
      return;
    }
    this.flushing = true;
    const batch = [...this.queue];
    this.queue = [];
    try {
      for (const item of batch) {
        if (item.type === "page") {
          await firstValueFrom(this.api.updatePage(item.id, item.patch));
        } else if (item.type === "block") {
          await firstValueFrom(this.api.updateBlock(item.id, item.patch));
        } else if (item.type === "reorder") {
          await firstValueFrom(this.api.reorderBlocks(item.payload));
        }
      }
      this.saveState$.next("saved");
    } catch {
      this.queue.unshift(...batch);
      this.saveState$.next("error");
    } finally {
      this.flushing = false;
    }
  }
}
