/// <reference types="jasmine" />
import { NotesStateService } from "./notes-state.service";

describe("NotesStateService", () => {
  it("exposes default view state and updates view plus selection", () => {
    const service = new NotesStateService();

    expect(service.view$.value).toEqual({ state: "active", sort: "updatedAt" });
    expect(service.selectedNoteId$.value).toBeNull();

    service.setView({ state: "archived", folderId: "folder-1", tag: "work", q: "plan", sort: "createdAt" });
    service.selectNote("note-1");

    expect(service.view$.value).toEqual({
      state: "archived",
      folderId: "folder-1",
      tag: "work",
      q: "plan",
      sort: "createdAt"
    });
    expect(service.selectedNoteId$.value).toBe("note-1");

    service.selectNote(null);
    expect(service.selectedNoteId$.value).toBeNull();
  });
});
