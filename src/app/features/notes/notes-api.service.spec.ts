/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { NotesApiService } from "./notes-api.service";
import { AppConfigService } from "../../core/config/app-config.service";

describe("NotesApiService", () => {
  let service: NotesApiService;
  let http: HttpTestingController;
  let cfg: { apiUrl: string };

  beforeEach(() => {
    cfg = { apiUrl: "https://api.example.test" };
    TestBed.configureTestingModule({
      providers: [
        NotesApiService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: cfg }
      ]
    });
    service = TestBed.inject(NotesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it("lists notes with filtered query params", () => {
    service
      .listNotes({
        state: "active",
        folderId: "folder-1",
        tag: "work",
        q: "roadmap",
        page: 2,
        pageSize: 25,
        sort: "createdAt"
      })
      .subscribe((resp) => {
        expect(resp.total).toBe(1);
      });

    const req = http.expectOne((request) => request.url === "/notes");
    expect(req.request.method).toBe("GET");
    expect(req.request.params.get("state")).toBe("active");
    expect(req.request.params.get("folderId")).toBe("folder-1");
    expect(req.request.params.get("tag")).toBe("work");
    expect(req.request.params.get("q")).toBe("roadmap");
    expect(req.request.params.get("page")).toBe("2");
    expect(req.request.params.get("pageSize")).toBe("25");
    expect(req.request.params.get("sort")).toBe("createdAt");
    req.flush({ items: [], page: 2, pageSize: 25, total: 1 });
  });

  it("uses proxy-relative urls on localhost and calls note endpoints", () => {
    service.getNote("n1").subscribe();
    http.expectOne("/notes/n1").flush({ id: "n1" });

    service.createNote({ title: "New", content: "", contentType: "markdown" }).subscribe();
    const create = http.expectOne("/notes");
    expect(create.request.method).toBe("POST");
    expect(create.request.body).toEqual({ title: "New", content: "", contentType: "markdown" });
    create.flush({ id: "n2" });

    service.updateNote("n2", { title: "Updated" }).subscribe();
    const update = http.expectOne("/notes/n2");
    expect(update.request.method).toBe("PATCH");
    expect(update.request.body).toEqual({ title: "Updated" });
    update.flush({ id: "n2" });

    service.softDelete("n2").subscribe();
    expect(http.expectOne("/notes/n2").request.method).toBe("DELETE");
  });

  it("calls folder, tag and revision endpoints", () => {
    service.restore("n1").subscribe();
    expect(http.expectOne("/notes/n1/restore").request.method).toBe("POST");

    service.hardDelete("n1").subscribe();
    expect(http.expectOne("/notes/n1/hard").request.method).toBe("DELETE");

    service.listFolders().subscribe();
    expect(http.expectOne("/notes/folders").request.method).toBe("GET");

    service.createFolder({ name: "Work" }).subscribe();
    const createFolder = http.expectOne("/notes/folders");
    expect(createFolder.request.method).toBe("POST");
    expect(createFolder.request.body).toEqual({ name: "Work" });

    service.updateFolder("f1", { name: "Renamed", order: 2 }).subscribe();
    const updateFolder = http.expectOne("/notes/folders/f1");
    expect(updateFolder.request.method).toBe("PATCH");
    expect(updateFolder.request.body).toEqual({ name: "Renamed", order: 2 });

    service.deleteFolder("f1").subscribe();
    expect(http.expectOne("/notes/folders/f1").request.method).toBe("DELETE");

    service.listTags("trash").subscribe();
    const tags = http.expectOne((request) => request.url === "/notes/tags");
    expect(tags.request.params.get("state")).toBe("trash");

    service.listRevisions("n1").subscribe();
    expect(http.expectOne("/notes/n1/revisions").request.method).toBe("GET");

    service.createRevision("n1", { title: "Snapshot", content: "Body" }).subscribe();
    const revision = http.expectOne("/notes/n1/revisions");
    expect(revision.request.method).toBe("POST");
    expect(revision.request.body).toEqual({ title: "Snapshot", content: "Body" });

    service.restoreRevision("n1", "r1").subscribe();
    expect(http.expectOne("/notes/n1/revisions/r1/restore").request.method).toBe("POST");

    http.match(() => true).forEach((request) => request.flush({}));
  });

  it("passes through http errors", () => {
    let errorValue: unknown;

    service.getNote("missing").subscribe({ error: (error) => (errorValue = error) });
    http.expectOne("/notes/missing").flush({ message: "missing" }, { status: 404, statusText: "Not Found" });

    expect(errorValue).toBeTruthy();
  });
});
