import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { debounceTime, filter, Subject, Subscription } from "rxjs";
import {
  NoteDto,
  NoteFolderDto,
  NoteRevisionDto,
  NoteTagCountDto,
  NoteShareDto
} from "personal-cloud-shared";
import { EmptyStateComponent } from "../../core/ui/empty-state.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { I18nService } from "../../core/utils/i18n.service";
import { NotesApiService } from "./notes-api.service";
import { NotesStateService } from "./notes-state.service";

@Component({
  selector: "app-notes",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, EmptyStateComponent],
  templateUrl: "./notes.component.html",
  styleUrls: ["./notes.component.css"]
})
export class NotesComponent implements OnInit, OnDestroy {
  notes: NoteDto[] = [];
  folders: NoteFolderDto[] = [];
  tags: NoteTagCountDto[] = [];
  revisions: NoteRevisionDto[] = [];

  selectedNote: NoteDto | null = null;
  loadingList = false;
  loadingEditor = false;
  errorMessage = "";

  state: "active" | "archived" | "trash" = "active";
  searchQuery = "";
  folderFilter: string | null = null;
  tagFilter: string | null = null;

  newFolderName = "";
  newTagName = "";
  shareLink = "";
  showShare = false;
  showHistory = false;
  shareVisibility: "link" | "public" | "private" = "link";

  private saveSubject = new Subject<NoteDto>();
  private subs = new Subscription();

  constructor(
    private api: NotesApiService,
    private stateService: NotesStateService,
    private route: ActivatedRoute,
    private router: Router,
    private snack: SnackbarService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    const initialView = this.stateService.view$.value;
    this.state = initialView.state;
    this.folderFilter = initialView.folderId ?? null;
    this.tagFilter = initialView.tag ?? null;
    this.searchQuery = initialView.q ?? "";

    this.subs.add(
      this.route.queryParamMap.subscribe((params) => {
        const state = params.get("state") as "active" | "archived" | "trash" | null;
        this.state = state || "active";
        this.stateService.setView({
          ...this.stateService.view$.value,
          state: this.state
        });
        this.loadNotes();
        this.loadTags();
      })
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const id = params.get("id");
        if (id) {
          this.selectNoteById(id);
        }
      })
    );

    this.subs.add(
      this.saveSubject.pipe(debounceTime(800)).subscribe((note) => {
        if (!note.id || this.state === "trash") return;
        this.persistNote(note);
      })
    );

    this.loadFolders();
    this.loadNotes();
    this.loadTags();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  setState(state: "active" | "archived" | "trash") {
    this.state = state;
    this.stateService.setView({
      ...this.stateService.view$.value,
      state: this.state
    });
    this.router.navigate(["/notes"], { queryParams: { state } });
  }

  setFolderFilter(folderId: string | null) {
    this.folderFilter = folderId;
    this.stateService.setView({
      ...this.stateService.view$.value,
      folderId
    });
    this.loadNotes();
  }

  setTagFilter(tag: string | null) {
    this.tagFilter = tag;
    this.stateService.setView({
      ...this.stateService.view$.value,
      tag
    });
    this.loadNotes();
  }

  clearFilters() {
    this.folderFilter = null;
    this.tagFilter = null;
    this.searchQuery = "";
    this.stateService.setView({
      ...this.stateService.view$.value,
      folderId: null,
      tag: null,
      q: ""
    });
    this.loadNotes();
  }

  loadNotes() {
    this.loadingList = true;
    this.errorMessage = "";
    this.api
      .listNotes({
        state: this.state,
        folderId: this.folderFilter || undefined,
        tag: this.tagFilter || undefined,
        q: this.searchQuery || undefined,
        page: 1,
        pageSize: 100,
        sort: "updatedAt"
      })
      .subscribe({
        next: (resp) => {
          this.notes = resp.items || [];
          this.loadingList = false;
          if (this.selectedNote) {
            const match = this.notes.find((note) => note.id === this.selectedNote?.id);
            if (match) this.selectedNote = { ...match };
          }
        },
        error: () => {
          this.loadingList = false;
          this.errorMessage = this.i18n.t("notes.error.loadFailed");
        }
      });
  }

  onSearchChange() {
    this.stateService.setView({
      ...this.stateService.view$.value,
      q: this.searchQuery
    });
    this.loadNotes();
  }

  loadFolders() {
    this.api.listFolders().subscribe({
      next: (items) => (this.folders = items || []),
      error: () => this.snack.show(this.i18n.t("notes.error.loadFoldersFailed"), "error")
    });
  }

  loadTags() {
    this.api.listTags(this.state).subscribe({
      next: (items) => (this.tags = items || []),
      error: () => this.snack.show(this.i18n.t("notes.error.loadTagsFailed"), "error")
    });
  }

  selectNote(note: NoteDto) {
    this.selectedNote = { ...note };
    this.showShare = false;
    this.showHistory = false;
    this.revisions = [];
    this.stateService.selectNote(note.id);
    this.router.navigate(["/notes", note.id], { queryParamsHandling: "merge" });
  }

  selectNoteById(id: string) {
    const existing = this.notes.find((note) => note.id === id);
    if (existing) {
      this.selectedNote = { ...existing };
      return;
    }
    this.loadingEditor = true;
    this.api.getNote(id).subscribe({
      next: (note) => {
        this.selectedNote = note;
        this.loadingEditor = false;
      },
      error: () => {
        this.loadingEditor = false;
      }
    });
  }

  createNote() {
    this.api.createNote({ title: "", content: "", contentType: "markdown" }).subscribe({
      next: (note) => {
        this.notes = [note, ...this.notes];
        this.selectNote(note);
        this.snack.show(this.i18n.t("notes.status.created"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.createFailed"), "error")
    });
  }

  updateNoteDraft() {
    if (!this.selectedNote) return;
    this.queueSave(this.selectedNote);
  }

  queueSave(note: NoteDto) {
    this.saveSubject.next({ ...note });
  }

  persistNote(note: NoteDto) {
    this.api
      .updateNote(note.id, {
        title: note.title,
        content: note.content,
        contentType: note.contentType,
        tags: note.tags,
        folderId: note.folderId ?? null,
        isPinned: note.isPinned,
        isFavorite: note.isFavorite,
        isArchived: note.isArchived
      })
      .subscribe({
        next: (updated) => {
          this.replaceInList(updated);
          if (this.selectedNote?.id === updated.id) {
            this.selectedNote = { ...updated };
          }
        },
        error: () => this.snack.show(this.i18n.t("notes.error.saveFailed"), "error")
      });
  }

  replaceInList(note: NoteDto) {
    const idx = this.notes.findIndex((item) => item.id === note.id);
    if (idx >= 0) {
      this.notes = [
        ...this.notes.slice(0, idx),
        { ...note },
        ...this.notes.slice(idx + 1)
      ];
    }
  }

  togglePinned() {
    if (!this.selectedNote) return;
    this.selectedNote.isPinned = !this.selectedNote.isPinned;
    this.queueSave(this.selectedNote);
  }

  toggleFavorite() {
    if (!this.selectedNote) return;
    this.selectedNote.isFavorite = !this.selectedNote.isFavorite;
    this.queueSave(this.selectedNote);
  }

  toggleArchive() {
    if (!this.selectedNote) return;
    this.selectedNote.isArchived = !this.selectedNote.isArchived;
    this.queueSave(this.selectedNote);
    this.loadNotes();
  }

  moveToTrash() {
    if (!this.selectedNote) return;
    this.api.softDelete(this.selectedNote.id).subscribe({
      next: () => {
        this.snack.show(this.i18n.t("notes.status.movedToTrash"), "success");
        this.selectedNote = null;
        this.loadNotes();
      },
      error: () => this.snack.show(this.i18n.t("notes.error.deleteFailed"), "error")
    });
  }

  restoreNote() {
    if (!this.selectedNote) return;
    this.api.restore(this.selectedNote.id).subscribe({
      next: (note) => {
        this.snack.show(this.i18n.t("notes.status.restored"), "success");
        this.selectedNote = note;
        this.loadNotes();
      },
      error: () => this.snack.show(this.i18n.t("notes.error.restoreFailed"), "error")
    });
  }

  hardDeleteNote() {
    if (!this.selectedNote) return;
    this.api.hardDelete(this.selectedNote.id).subscribe({
      next: () => {
        this.snack.show(this.i18n.t("notes.status.deleted"), "success");
        this.selectedNote = null;
        this.loadNotes();
      },
      error: () => this.snack.show(this.i18n.t("notes.error.hardDeleteFailed"), "error")
    });
  }

  addTag() {
    if (!this.selectedNote) return;
    const value = this.newTagName.trim();
    if (!value) return;
    const tags = new Set(this.selectedNote.tags || []);
    tags.add(value);
    this.selectedNote.tags = Array.from(tags);
    this.newTagName = "";
    this.queueSave(this.selectedNote);
    this.loadTags();
  }

  removeTag(tag: string) {
    if (!this.selectedNote) return;
    this.selectedNote.tags = (this.selectedNote.tags || []).filter((item) => item !== tag);
    this.queueSave(this.selectedNote);
    this.loadTags();
  }

  changeFolder(folderId: string | null) {
    if (!this.selectedNote) return;
    this.selectedNote.folderId = folderId;
    this.queueSave(this.selectedNote);
  }

  createFolder() {
    const name = this.newFolderName.trim();
    if (!name) return;
    this.api.createFolder({ name }).subscribe({
      next: (folder) => {
        this.folders = [...this.folders, folder].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        this.newFolderName = "";
        this.snack.show(this.i18n.t("notes.status.folderCreated"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.folderCreateFailed"), "error")
    });
  }

  deleteFolder(folderId: string) {
    this.api.deleteFolder(folderId).subscribe({
      next: () => {
        this.folders = this.folders.filter((folder) => folder.id !== folderId);
        if (this.folderFilter === folderId) this.folderFilter = null;
        this.loadNotes();
        this.snack.show(this.i18n.t("notes.status.folderDeleted"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.folderDeleteFailed"), "error")
    });
  }

  openShare() {
    if (!this.selectedNote) return;
    this.api.createShare(this.selectedNote.id, { visibility: this.shareVisibility }).subscribe({
      next: (share) => {
        this.shareLink = share.url || "";
        this.showShare = true;
        this.snack.show(this.i18n.t("notes.status.shareCreated"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.shareFailed"), "error")
    });
  }

  copyShare() {
    if (!this.shareLink) return;
    navigator.clipboard?.writeText(this.shareLink);
    this.snack.show(this.i18n.t("notes.status.linkCopied"), "success");
  }

  toggleHistory() {
    if (!this.selectedNote) return;
    this.showHistory = !this.showHistory;
    if (this.showHistory) {
      this.api.listRevisions(this.selectedNote.id).subscribe({
        next: (items) => (this.revisions = items),
        error: () => this.snack.show(this.i18n.t("notes.error.historyLoadFailed"), "error")
      });
    }
  }

  createRevision() {
    if (!this.selectedNote) return;
    this.api.createRevision(this.selectedNote.id, { title: this.selectedNote.title, content: this.selectedNote.content }).subscribe({
      next: (rev) => {
        this.revisions = [rev, ...this.revisions];
        this.snack.show(this.i18n.t("notes.status.revisionSaved"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.revisionFailed"), "error")
    });
  }

  restoreRevision(revId: string) {
    if (!this.selectedNote) return;
    this.api.restoreRevision(this.selectedNote.id, revId).subscribe({
      next: (note) => {
        this.selectedNote = note;
        this.replaceInList(note);
        this.snack.show(this.i18n.t("notes.status.revisionRestored"), "success");
      },
      error: () => this.snack.show(this.i18n.t("notes.error.restoreFailed"), "error")
    });
  }

  noteExcerpt(note: NoteDto) {
    const text = (note.content || "").replace(/\n/g, " ").trim();
    return text.length > 160 ? `${text.slice(0, 160)}…` : text;
  }

  trackById(_: number, item: { id: string }) {
    return item.id;
  }
}
