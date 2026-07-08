/// <reference types="jasmine" />
import { convertToParamMap, Router } from "@angular/router";
import { fakeAsync, tick } from "@angular/core/testing";
import { BehaviorSubject, of, throwError } from "rxjs";
import { NotesComponent } from "./notes.component";
import { NotesApiService } from "./notes-api.service";
import { NotesStateService } from "./notes-state.service";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { I18nService } from "../../core/utils/i18n.service";

describe("NotesComponent", () => {
  let api: jasmine.SpyObj<NotesApiService>;
  let state: NotesStateService;
  let route: {
    queryParamMap: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
    paramMap: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  };
  let router: jasmine.SpyObj<Router>;
  let snack: jasmine.SpyObj<SnackbarService>;
  let i18n: jasmine.SpyObj<I18nService>;

  const note = {
    id: "n1",
    title: "Note 1",
    content: "First\nbody",
    contentType: "markdown",
    tags: ["work"],
    folderId: "f1",
    isPinned: false,
    isFavorite: false,
    isArchived: false
  };

  const createComponent = () =>
    new NotesComponent(api, state, route as never, router, snack, i18n);

  beforeEach(() => {
    api = jasmine.createSpyObj<NotesApiService>("NotesApiService", [
      "listNotes",
      "getNote",
      "createNote",
      "updateNote",
      "softDelete",
      "restore",
      "hardDelete",
      "listFolders",
      "createFolder",
      "deleteFolder",
      "listTags",
      "listRevisions",
      "createRevision",
      "restoreRevision"
    ]);
    api.listNotes.and.returnValue(of({ items: [note], page: 1, pageSize: 100, total: 1 }) as never);
    api.getNote.and.returnValue(of(note) as never);
    api.createNote.and.returnValue(of({ ...note, id: "n2", title: "" }) as never);
    api.updateNote.and.callFake((_id: string, patch: object) => of({ ...note, ...patch }) as never);
    api.softDelete.and.returnValue(of(undefined) as never);
    api.restore.and.returnValue(of({ ...note, id: "n-restored" }) as never);
    api.hardDelete.and.returnValue(of(undefined) as never);
    api.listFolders.and.returnValue(of([{ id: "f1", name: "Work", order: 2 }]) as never);
    api.createFolder.and.returnValue(of({ id: "f2", name: "Home", order: 1 }) as never);
    api.deleteFolder.and.returnValue(of(undefined) as never);
    api.listTags.and.returnValue(of([{ tag: "work", count: 1 }]) as never);
    api.listRevisions.and.returnValue(of([{ id: "r1", noteId: "n1", title: "Rev" }]) as never);
    api.createRevision.and.returnValue(of({ id: "r2", noteId: "n1", title: "Snapshot" }) as never);
    api.restoreRevision.and.returnValue(of({ ...note, title: "Restored revision" }) as never);

    state = new NotesStateService();
    route = {
      queryParamMap: new BehaviorSubject(convertToParamMap({})),
      paramMap: new BehaviorSubject(convertToParamMap({}))
    };
    router = jasmine.createSpyObj<Router>("Router", ["navigate"]);
    router.navigate.and.resolveTo(true);
    snack = jasmine.createSpyObj<SnackbarService>("SnackbarService", ["show"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  it("initializes from route and state, then loads notes, folders and tags", () => {
    state.setView({ state: "archived", folderId: "f1", tag: "work", q: "roadmap", sort: "updatedAt" });
    route.queryParamMap.next(convertToParamMap({ state: "trash" }));

    const component = createComponent();
    component.ngOnInit();

    expect(component.state).toBe("trash");
    expect(component.folderFilter).toBe("f1");
    expect(component.tagFilter).toBe("work");
    expect(component.searchQuery).toBe("roadmap");
    expect(api.listNotes).toHaveBeenCalledWith({
      state: "trash",
      folderId: "f1",
      tag: "work",
      q: "roadmap",
      page: 1,
      pageSize: 100,
      sort: "updatedAt"
    });
    expect(component.notes.length).toBe(1);
    expect(component.folders.length).toBe(1);
    expect(component.tags.length).toBe(1);

    component.ngOnDestroy();
  });

  it("maps list, folder and tag loading failures", () => {
    api.listNotes.and.returnValue(throwError(() => new Error("boom")) as never);
    api.listFolders.and.returnValue(throwError(() => new Error("boom")) as never);
    api.listTags.and.returnValue(throwError(() => new Error("boom")) as never);
    const component = createComponent();

    component.loadNotes();
    component.loadFolders();
    component.loadTags();

    expect(component.errorMessage).toBe("notes.error.loadFailed");
    expect(snack.show).toHaveBeenCalledWith("notes.error.loadFoldersFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.loadTagsFailed", "error");
  });

  it("defaults empty note collections when backend payloads omit arrays", () => {
    api.listNotes.and.returnValue(of({ items: undefined, page: 1, pageSize: 100, total: 0 }) as never);
    api.listFolders.and.returnValue(of(undefined) as never);
    api.listTags.and.returnValue(of(undefined) as never);
    const component = createComponent();

    component.loadNotes();
    component.loadFolders();
    component.loadTags();

    expect(component.notes).toEqual([]);
    expect(component.folders).toEqual([]);
    expect(component.tags).toEqual([]);
  });

  it("sets state and filters while keeping shared view state synchronized", () => {
    const component = createComponent();
    spyOn(component, "loadNotes");

    component.setState("archived");
    expect(router.navigate).toHaveBeenCalledWith(["/notes"], { queryParams: { state: "archived" } });
    expect(state.view$.value.state).toBe("archived");

    component.setFolderFilter("f1");
    expect(state.view$.value.folderId).toBe("f1");
    component.setTagFilter("work");
    expect(state.view$.value.tag).toBe("work");
    component.searchQuery = "find me";
    component.onSearchChange();
    expect(state.view$.value.q).toBe("find me");

    component.clearFilters();
    expect(component.folderFilter).toBeNull();
    expect(component.tagFilter).toBeNull();
    expect(component.searchQuery).toBe("");
    expect(component.loadNotes).toHaveBeenCalledTimes(4);
  });

  it("selects notes from list or API and creates notes", () => {
    const component = createComponent();
    component.notes = [note] as never;

    component.selectNote(note as never);
    expect(component.selectedNote?.id).toBe("n1");
    expect(state.selectedNoteId$.value).toBe("n1");
    expect(router.navigate).toHaveBeenCalledWith(["/notes", "n1"], { queryParamsHandling: "merge" });

    component.selectNoteById("missing");
    expect(api.getNote).toHaveBeenCalledWith("missing");
    expect(component.loadingEditor).toBeFalse();

    component.createNote();
    expect(api.createNote).toHaveBeenCalledWith({ title: "", content: "", contentType: "markdown" });
    expect(component.notes[0].id).toBe("n2");
    expect(snack.show).toHaveBeenCalledWith("notes.status.created", "success");
  });

  it("selects notes from existing data and handles editor/create failures", () => {
    const component = createComponent();
    component.notes = [note] as never;

    component.selectNoteById("n1");
    expect(component.selectedNote?.id).toBe("n1");
    expect(api.getNote).not.toHaveBeenCalled();

    api.getNote.and.returnValue(throwError(() => new Error("missing")) as never);
    component.selectNoteById("missing");
    expect(component.loadingEditor).toBeFalse();

    api.createNote.and.returnValue(throwError(() => new Error("boom")) as never);
    component.createNote();
    expect(snack.show).toHaveBeenCalledWith("notes.error.createFailed", "error");
  });

  it("refreshes the selected note when a matching list item is reloaded", () => {
    const component = createComponent();
    component.selectedNote = { ...note, title: "Stale title" } as never;
    api.listNotes.and.returnValue(
      of({ items: [{ ...note, title: "Fresh title" }], page: 1, pageSize: 100, total: 1 }) as never
    );

    component.loadNotes();

    expect((component.selectedNote as unknown as { title: string } | null)?.title).toBe("Fresh title");
  });

  it("loads a route note id during initialization", () => {
    route.paramMap.next(convertToParamMap({ id: "n-route" }));
    const component = createComponent();

    component.ngOnInit();

    expect(api.getNote).toHaveBeenCalledWith("n-route");
    expect(component.selectedNote?.id).toBe("n1");

    component.ngOnDestroy();
  });

  it("queues draft updates only when a note is selected", () => {
    const component = createComponent();
    spyOn(component, "queueSave");

    component.updateNoteDraft();
    expect(component.queueSave).not.toHaveBeenCalled();

    component.selectedNote = { ...note } as never;
    component.updateNoteDraft();
    expect(component.queueSave).toHaveBeenCalledWith(component.selectedNote as never);
  });

  it("persists drafts immediately or through the debounced queue", fakeAsync(() => {
    const component = createComponent();
    component.ngOnInit();
    api.updateNote.calls.reset();
    component.notes = [note] as never;
    component.selectedNote = { ...note, title: "Updated", isPinned: false } as never;

    component.persistNote(component.selectedNote as never);
    expect(api.updateNote).toHaveBeenCalledWith("n1", jasmine.objectContaining({ title: "Updated" }));
    expect(component.notes[0].title).toBe("Updated");

    component.togglePinned();
    tick(800);
    expect(api.updateNote).toHaveBeenCalledWith("n1", jasmine.objectContaining({ isPinned: true }));

    component.state = "trash";
    component.toggleFavorite();
    tick(800);
    expect(api.updateNote.calls.count()).toBe(2);

    component.ngOnDestroy();
  }));

  it("toggles favorite/archive and maps save failures", () => {
    const component = createComponent();
    component.selectedNote = { ...note } as never;
    spyOn(component, "queueSave");
    spyOn(component, "loadNotes");

    component.toggleFavorite();
    expect((component.selectedNote as { isFavorite: boolean } | null)?.isFavorite).toBeTrue();
    component.toggleArchive();
    expect((component.selectedNote as { isArchived: boolean } | null)?.isArchived).toBeTrue();
    expect(component.loadNotes).toHaveBeenCalled();

    api.updateNote.and.returnValue(throwError(() => new Error("boom")) as never);
    component.persistNote(component.selectedNote as never);
    expect(snack.show).toHaveBeenCalledWith("notes.error.saveFailed", "error");
  });

  it("persists null folder ids and handles missing tag/content collections", () => {
    const component = createComponent();
    spyOn(component, "queueSave");
    spyOn(component, "loadTags");
    component.selectedNote = { ...note, folderId: undefined, tags: undefined } as never;

    component.persistNote(component.selectedNote as never);
    expect(api.updateNote).toHaveBeenCalledWith(
      "n1",
      jasmine.objectContaining({ folderId: null })
    );

    component.newTagName = " lonely ";
    component.addTag();
    expect((component.selectedNote as { tags: string[] }).tags).toEqual(["lonely"]);

    component.removeTag("lonely");
    expect((component.selectedNote as { tags: string[] }).tags).toEqual([]);

    expect(component.noteExcerpt({ id: "x" } as never)).toBe("");
  });

  it("moves, restores and permanently deletes notes", () => {
    const component = createComponent();
    spyOn(component, "loadNotes");
    component.selectedNote = { ...note } as never;

    component.moveToTrash();
    expect(api.softDelete).toHaveBeenCalledWith("n1");
    expect(component.selectedNote).toBeNull();
    expect(snack.show).toHaveBeenCalledWith("notes.status.movedToTrash", "success");

    component.selectedNote = { ...note } as never;
    component.restoreNote();
    expect(api.restore).toHaveBeenCalledWith("n1");
    expect((component.selectedNote as { id: string } | null)?.id).toBe("n-restored");

    component.selectedNote = { ...note } as never;
    component.hardDeleteNote();
    expect(api.hardDelete).toHaveBeenCalledWith("n1");
    expect(component.selectedNote).toBeNull();
    expect(component.loadNotes).toHaveBeenCalledTimes(3);
  });

  it("manages tags, folders and folder filters", () => {
    const component = createComponent();
    spyOn(component, "queueSave");
    spyOn(component, "loadTags");
    spyOn(component, "loadNotes");
    component.selectedNote = { ...note, tags: ["work"] } as never;

    component.newTagName = " work ";
    component.addTag();
    expect((component.selectedNote as { tags: string[] }).tags).toEqual(["work"]);
    component.newTagName = " personal ";
    component.addTag();
    expect((component.selectedNote as { tags: string[] }).tags).toEqual(["work", "personal"]);
    expect(component.newTagName).toBe("");

    component.removeTag("work");
    expect((component.selectedNote as { tags: string[] }).tags).toEqual(["personal"]);
    component.changeFolder(null);
    expect((component.selectedNote as { folderId: string | null }).folderId).toBeNull();

    component.newFolderName = " Home ";
    component.createFolder();
    expect(api.createFolder).toHaveBeenCalledWith({ name: "Home" });
    expect(component.folders[0].id).toBe("f2");
    expect(snack.show).toHaveBeenCalledWith("notes.status.folderCreated", "success");

    component.folders = [{ id: "f2", name: "Home" }] as never;
    component.folderFilter = "f2";
    component.deleteFolder("f2");
    expect(component.folders).toEqual([]);
    expect(component.folderFilter).toBeNull();
    expect(snack.show).toHaveBeenCalledWith("notes.status.folderDeleted", "success");
  });

  it("ignores empty tag/folder values and no-op actions without selected note", () => {
    const component = createComponent();
    spyOn(component, "queueSave");
    spyOn(component, "loadNotes");
    spyOn(component, "loadTags");

    component.togglePinned();
    component.toggleFavorite();
    component.toggleArchive();
    component.moveToTrash();
    component.restoreNote();
    component.hardDeleteNote();
    component.addTag();
    component.removeTag("work");
    component.changeFolder("f1");
    component.openShare();
    component.toggleHistory();
    component.createRevision();
    component.restoreRevision("r1");

    expect(component.queueSave).not.toHaveBeenCalled();
    expect(api.softDelete).not.toHaveBeenCalled();
    expect(api.restore).not.toHaveBeenCalled();
    expect(api.hardDelete).not.toHaveBeenCalled();
    expect(api.listRevisions).not.toHaveBeenCalled();
    expect(api.createRevision).not.toHaveBeenCalled();
    expect(api.restoreRevision).not.toHaveBeenCalled();
    expect(component.sharePanelOpen).toBeFalse();

    component.selectedNote = { ...note } as never;
    component.newTagName = " ";
    component.addTag();
    expect(component.queueSave).not.toHaveBeenCalled();

    component.newFolderName = " ";
    component.createFolder();
    expect(api.createFolder).not.toHaveBeenCalled();
  });

  it("maps note action and folder failures", () => {
    const component = createComponent();
    component.selectedNote = { ...note } as never;
    api.softDelete.and.returnValue(throwError(() => new Error("boom")) as never);
    api.restore.and.returnValue(throwError(() => new Error("boom")) as never);
    api.hardDelete.and.returnValue(throwError(() => new Error("boom")) as never);
    api.createFolder.and.returnValue(throwError(() => new Error("boom")) as never);
    api.deleteFolder.and.returnValue(throwError(() => new Error("boom")) as never);

    component.moveToTrash();
    component.restoreNote();
    component.hardDeleteNote();
    component.newFolderName = "Home";
    component.createFolder();
    component.deleteFolder("f1");

    expect(snack.show).toHaveBeenCalledWith("notes.error.deleteFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.restoreFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.hardDeleteFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.folderCreateFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.folderDeleteFailed", "error");
  });

  it("opens sharing with fallback title and closes it", () => {
    const component = createComponent();
    component.selectedNote = { ...note, title: "" } as never;

    component.openShare();
    expect(component.shareTargetType).toBe("note");
    expect(component.shareTargetId).toBe("n1");
    expect(component.shareTargetName).toBe("notes.untitled");
    expect(component.sharePanelOpen).toBeTrue();

    component.closeSharePanel();
    expect(component.sharePanelOpen).toBeFalse();
    expect(component.shareTargetType).toBeNull();
  });

  it("loads history, creates revisions and restores revisions", () => {
    const component = createComponent();
    component.notes = [note] as never;
    component.selectedNote = { ...note } as never;

    component.toggleHistory();
    expect(component.showHistory).toBeTrue();
    expect(component.revisions.length).toBe(1);

    component.createRevision();
    expect(api.createRevision).toHaveBeenCalledWith("n1", { title: "Note 1", content: "First\nbody" });
    expect(component.revisions[0].id).toBe("r2");

    component.restoreRevision("r1");
    expect(api.restoreRevision).toHaveBeenCalledWith("n1", "r1");
    expect((component.selectedNote as { title: string } | null)?.title).toBe("Restored revision");
    expect(component.notes[0].title).toBe("Restored revision");
  });

  it("maps history failures and formats helpers", () => {
    const component = createComponent();
    component.selectedNote = { ...note } as never;
    api.listRevisions.and.returnValue(throwError(() => new Error("boom")) as never);
    api.createRevision.and.returnValue(throwError(() => new Error("boom")) as never);
    api.restoreRevision.and.returnValue(throwError(() => new Error("boom")) as never);

    component.toggleHistory();
    component.createRevision();
    component.restoreRevision("r1");

    expect(snack.show).toHaveBeenCalledWith("notes.error.historyLoadFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.revisionFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("notes.error.restoreFailed", "error");
    expect(component.noteExcerpt({ content: "a".repeat(170) } as never)).toBe(`${"a".repeat(160)}…`);
    expect(component.noteExcerpt({ content: "line\nbreak" } as never)).toBe("line break");
    expect(component.trackById(0, { id: "x" })).toBe("x");
  });
});
