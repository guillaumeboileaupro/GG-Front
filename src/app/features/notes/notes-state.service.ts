import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

export type NotesViewState = {
  state: "active" | "archived" | "trash";
  folderId?: string | null;
  tag?: string | null;
  q?: string;
  sort?: "updatedAt" | "createdAt";
};

@Injectable({ providedIn: "root" })
export class NotesStateService {
  readonly view$ = new BehaviorSubject<NotesViewState>({ state: "active", sort: "updatedAt" });
  readonly selectedNoteId$ = new BehaviorSubject<string | null>(null);

  setView(next: NotesViewState) {
    this.view$.next(next);
  }

  selectNote(id: string | null) {
    this.selectedNoteId$.next(id);
  }
}
