/// <reference types="jasmine" />
import { of, throwError } from "rxjs";
import { AlbumsComponent } from "./albums.component";

const DEMO_PHOTOS = [
  { id: "photo-1", filename: "mountain-lake.jpg", matches: ["nature", "mountain"] },
  { id: "photo-2", filename: "city-night.jpg", matches: ["city", "night"] },
  { id: "photo-3", filename: "forest-path.jpg", matches: ["forest", "path"] },
  { id: "photo-4", filename: "beach-sunrise.jpg", matches: ["beach", "sunrise"] },
  { id: "photo-5", filename: "coffee-table.jpg", matches: ["coffee", "indoor"] },
  { id: "photo-6", filename: "cat-window.jpg", matches: ["cat", "pet"] },
  { id: "photo-7", filename: "road-trip.jpg", matches: ["road", "travel"] },
  { id: "photo-8", filename: "snow-cabin.jpg", matches: ["snow", "cabin"] },
  { id: "photo-9", filename: "river-bridge.jpg", matches: ["river", "bridge"] },
  { id: "photo-10", filename: "desert-dunes.jpg", matches: ["desert", "dunes"] }
];

class MockApiService {
  listAlbums = jasmine.createSpy().and.returnValue(of([]));
  getAlbum = jasmine.createSpy();
  updateAlbum = jasmine.createSpy();
  createAlbum = jasmine.createSpy();
  getTimeline = jasmine.createSpy();
  addImagesToAlbum = jasmine.createSpy();
  removeImageFromAlbum = jasmine.createSpy();
  searchPhotosByKeywords = jasmine.createSpy();
  getPhotoThumbnail = jasmine.createSpy().and.returnValue(of(new Blob()));
  getPhotoFile = jasmine.createSpy();
  deleteFile = jasmine.createSpy();
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("AlbumsComponent swipe builder", () => {
  let component: AlbumsComponent;
  let api: MockApiService;

  beforeEach(() => {
    jasmine.clock().install();
    api = new MockApiService();
    api.addImagesToAlbum.and.returnValue(
      of({
        album: { id: "a1", name: "Album 1", photoCount: 1 },
        images: [{ imageId: DEMO_PHOTOS[0].id, name: DEMO_PHOTOS[0].filename }]
      })
    );
    component = new AlbumsComponent(api as never, new MockI18nService() as never);
    component.activeAlbum = { id: "a1", name: "Album 1", photoCount: 0 } as never;
    component.aiCandidates = [
      {
        score: 0.91,
        matches: DEMO_PHOTOS[0].matches,
        photo: { id: DEMO_PHOTOS[0].id, filename: DEMO_PHOTOS[0].filename } as never
      } as never
    ];
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("swipeLeft skips candidate and never calls add/delete", () => {
    component.swipeLeft();

    expect(component.aiSwipeDirection).toBe("left");
    jasmine.clock().tick(150);

    expect(component.aiSkipCount).toBe(1);
    expect(component.aiIndex).toBe(1);
    expect(api.addImagesToAlbum).not.toHaveBeenCalled();
    expect(api.deleteFile).not.toHaveBeenCalled();
  });

  it("swipeRight adds candidate to album and advances", () => {
    component.swipeRight();

    expect(api.addImagesToAlbum).toHaveBeenCalledWith("a1", [DEMO_PHOTOS[0].id]);
    expect(component.aiDecisionLoading).toBeFalse();
    jasmine.clock().tick(130);

    expect(component.aiLikeCount).toBe(1);
    expect(component.aiIndex).toBe(1);
    expect(api.deleteFile).not.toHaveBeenCalled();
  });

  it("pointer swipe right over threshold triggers keep/add", () => {
    const rightSpy = spyOn(component, "swipeRight");
    const leftSpy = spyOn(component, "swipeLeft");

    component.onAiPointerDown({ pointerId: 1, clientX: 100, clientY: 100 } as PointerEvent);
    component.onAiPointerMove({ pointerId: 1, clientX: 260, clientY: 120 } as PointerEvent);
    component.onAiPointerUp({ pointerId: 1, clientX: 260, clientY: 120 } as PointerEvent);

    expect(rightSpy).toHaveBeenCalled();
    expect(leftSpy).not.toHaveBeenCalled();
  });

  it("pointer swipe left over threshold triggers skip", () => {
    const rightSpy = spyOn(component, "swipeRight");
    const leftSpy = spyOn(component, "swipeLeft");

    component.onAiPointerDown({ pointerId: 1, clientX: 260, clientY: 120 } as PointerEvent);
    component.onAiPointerMove({ pointerId: 1, clientX: 80, clientY: 130 } as PointerEvent);
    component.onAiPointerUp({ pointerId: 1, clientX: 80, clientY: 130 } as PointerEvent);

    expect(leftSpy).toHaveBeenCalled();
    expect(rightSpy).not.toHaveBeenCalled();
  });

  it("small pointer movement resets card and does not decide", () => {
    const rightSpy = spyOn(component, "swipeRight");
    const leftSpy = spyOn(component, "swipeLeft");

    component.onAiPointerDown({ pointerId: 1, clientX: 100, clientY: 100 } as PointerEvent);
    component.onAiPointerMove({ pointerId: 1, clientX: 140, clientY: 105 } as PointerEvent);
    component.onAiPointerUp({ pointerId: 1, clientX: 140, clientY: 105 } as PointerEvent);

    expect(leftSpy).not.toHaveBeenCalled();
    expect(rightSpy).not.toHaveBeenCalled();
    expect(component.aiDragX).toBe(0);
    expect(component.aiDragY).toBe(0);
  });

  it("processes 10 photos in order with keep/skip decisions", () => {
    component.aiCandidates = DEMO_PHOTOS.map((photo, index) => ({
      score: 0.9 - index * 0.1,
      matches: photo.matches,
      photo: { id: photo.id, filename: photo.filename } as never
    })) as never;

    const keptIndexes = [0, 2, 4, 6, 8];
    const albumResponses = keptIndexes.map((_, index) =>
      of({
        album: { id: "a1", name: "Album 1", photoCount: index + 1 },
        images: keptIndexes
          .slice(0, index + 1)
          .map((photoIndex) => ({ imageId: DEMO_PHOTOS[photoIndex].id, name: DEMO_PHOTOS[photoIndex].filename }))
      })
    );
    api.addImagesToAlbum.and.returnValues(...albumResponses);

    for (let i = 0; i < DEMO_PHOTOS.length; i += 1) {
      if (i % 2 === 0) {
        component.swipeRight();
        jasmine.clock().tick(130);
      } else {
        component.swipeLeft();
        jasmine.clock().tick(150);
      }
    }

    expect(component.aiLikeCount).toBe(5);
    expect(component.aiSkipCount).toBe(5);
    expect(component.aiIndex).toBe(10);
    expect(api.addImagesToAlbum).toHaveBeenCalledTimes(5);
    expect(api.addImagesToAlbum.calls.argsFor(0)).toEqual(["a1", [DEMO_PHOTOS[0].id]]);
    expect(api.addImagesToAlbum.calls.argsFor(1)).toEqual(["a1", [DEMO_PHOTOS[2].id]]);
    expect(api.addImagesToAlbum.calls.argsFor(2)).toEqual(["a1", [DEMO_PHOTOS[4].id]]);
    expect(api.addImagesToAlbum.calls.argsFor(3)).toEqual(["a1", [DEMO_PHOTOS[6].id]]);
    expect(api.addImagesToAlbum.calls.argsFor(4)).toEqual(["a1", [DEMO_PHOTOS[8].id]]);
  });
});

describe("AlbumsComponent album management", () => {
  let component: AlbumsComponent;
  let api: MockApiService;

  const album = { id: "a1", name: "Album 1", description: "Desc", photoCount: 1 };
  const image = { imageId: "photo-1", name: "Photo 1" };

  beforeEach(() => {
    jasmine.clock().install();
    api = new MockApiService();
    spyOn(URL, "createObjectURL").and.returnValue("blob:test");
    spyOn(URL, "revokeObjectURL");
    component = new AlbumsComponent(api as never, new MockI18nService() as never);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("loads albums and maps list failures", () => {
    api.listAlbums.and.returnValue(of([album]));

    component.loadAlbums();
    expect(component.albums).toEqual([album] as never);
    expect(component.listLoading).toBeFalse();

    api.listAlbums.and.returnValue(throwError(() => new Error("boom")));
    component.loadAlbums();
    expect(component.listError).toBe("album.error.load");
  });

  it("defaults list and detail arrays when backend payloads omit them", () => {
    api.listAlbums.and.returnValue(of(undefined as never));
    component.loadAlbums();
    expect(component.albums).toEqual([]);

    api.getAlbum.and.returnValue(of({ album, images: undefined } as never));
    component.loadAlbumDetail("a1");
    expect(component.albumImages).toEqual([]);
  });

  it("initializes albums and handles detail failures or menu toggles", () => {
    api.listAlbums.and.returnValue(of([album]));
    component.ngOnInit();
    expect(api.listAlbums).toHaveBeenCalled();
    expect(component.albums).toEqual([album] as never);

    api.getAlbum.and.returnValue(throwError(() => new Error("boom")));
    component.loadAlbumDetail("a1");
    expect(component.detailLoading).toBeFalse();

    component.openEditPanel();
    expect(component.editPanelOpen).toBeFalse();

    component.toggleMenu();
    expect(component.menuOpen).toBeTrue();
    component.toggleMenu();
    expect(component.menuOpen).toBeFalse();

    component.menuOpen = true;
    component.toggleAiBuilder();
    expect(component.aiBuilderOpen).toBeTrue();
    expect(component.aiError).toBe("");
    expect(component.menuOpen).toBeFalse();
  });

  it("opens album details and returns to the list", () => {
    component.albums = [{ ...album, name: "Old name" }] as never;
    api.getAlbum.and.returnValue(of({ album: { ...album, name: "Updated" }, images: [image] }));

    component.openAlbum(album as never);
    expect(component.view).toBe("detail");
    expect(component.activeAlbum?.name).toBe("Updated");
    expect(component.albumImages).toEqual([image] as never);
    expect(component.albums[0].name).toBe("Updated");

    component.backToList();
    expect(component.view).toBe("list");
    expect(component.activeAlbum).toBeNull();
    expect(component.albumImages).toEqual([]);
    expect(component.sharePanelOpen).toBeFalse();
  });

  it("creates and updates albums from the panel", () => {
    api.createAlbum.and.returnValue(of({ id: "a2", name: "New", description: "", photoCount: 0 }));
    component.openCreatePanel();
    component.formName = "  New  ";
    component.formDescription = "  ";

    component.savePanel();
    expect(api.createAlbum).toHaveBeenCalledWith({ name: "New", description: "" });
    expect(component.albums[0].name).toBe("New");
    expect(component.createPanelOpen).toBeFalse();

    component.activeAlbum = album as never;
    component.albums = [album] as never;
    api.updateAlbum.and.returnValue(of({ ...album, name: "Renamed" }));
    component.openEditPanel();
    component.formName = " Renamed ";

    component.savePanel();
    expect(api.updateAlbum).toHaveBeenCalledWith("a1", { name: "Renamed", description: "Desc" });
    expect((component.activeAlbum as { name: string } | null)?.name).toBe("Renamed");
    expect(component.albums[0].name).toBe("Renamed");
    expect(component.editPanelOpen).toBeFalse();
  });

  it("opens the edit panel with empty fallback values", () => {
    component.activeAlbum = { id: "a1", photoCount: 0 } as never;

    component.openEditPanel();

    expect(component.formName).toBe("");
    expect(component.formDescription).toBe("");
  });

  it("validates panel names and maps create or update failures", () => {
    component.openCreatePanel();
    component.formName = " ";
    component.savePanel();
    expect(component.panelError).toBe("album.error.nameRequired");

    api.createAlbum.and.returnValue(throwError(() => new Error("boom")));
    component.formName = "New";
    component.savePanel();
    expect(component.panelError).toBe("album.error.createFailed");

    component.activeAlbum = album as never;
    component.openEditPanel();
    api.updateAlbum.and.returnValue(throwError(() => new Error("boom")));
    component.savePanel();
    expect(component.panelError).toBe("album.error.updateFailed");
  });

  it("loads available photos and adds selected photos", () => {
    api.getTimeline.and.returnValue(of({ items: [{ id: "photo-1", filename: "p1.jpg" }] }));
    component.openAddPhotos();
    expect(component.availablePhotos.length).toBe(1);
    expect(component.availableLoading).toBeFalse();

    component.activeAlbum = album as never;
    api.addImagesToAlbum.and.returnValue(of({ album: { ...album, photoCount: 2 }, images: [image] }));
    component.togglePhotoSelection("photo-1");
    component.addSelectedPhotos();

    expect(api.addImagesToAlbum).toHaveBeenCalledWith("a1", ["photo-1"]);
    expect(component.addPhotosOpen).toBeFalse();
    expect(component.albumImages).toEqual([image] as never);
  });

  it("defaults available and album image collections during photo mutations", () => {
    api.getTimeline.and.returnValue(of({ items: undefined } as never));
    component.loadAvailablePhotos();
    expect(component.availablePhotos).toEqual([]);

    component.activeAlbum = album as never;
    component.selectedPhotoIds.add("photo-1");
    api.addImagesToAlbum.and.returnValue(of({ album: { ...album, photoCount: 2 }, images: undefined } as never));
    component.addSelectedPhotos();
    expect(component.albumImages).toEqual([]);

    api.removeImageFromAlbum.and.returnValue(of({ album: { ...album, photoCount: 0 }, images: undefined } as never));
    component.removeImage("photo-1");
    expect(component.albumImages).toEqual([]);
  });

  it("ignores album actions when required state is missing", () => {
    component.addSelectedPhotos();
    component.selectedPhotoIds.add("photo-1");
    component.addSelectedPhotos();
    expect(api.addImagesToAlbum).not.toHaveBeenCalled();

    component.removeImage("photo-1");
    expect(api.removeImageFromAlbum).not.toHaveBeenCalled();

    component.openShare();
    expect(component.sharePanelOpen).toBeFalse();

    component.aiKeywords = "nature";
    component.generateAiCandidates();
    expect(api.searchPhotosByKeywords).not.toHaveBeenCalled();

    component.openViewer(-1);
    component.openViewer(0);
    expect(component.viewerOpen).toBeFalse();

    component.prevViewer();
    component.nextViewer();
    expect(component.viewerIndex).toBe(0);
    expect(component.viewerImageUrl()).toBe("");
  });

  it("toggles photo selections and resolves candidate image urls", () => {
    component.togglePhotoSelection("photo-1");
    expect(component.selectedPhotoIds.has("photo-1")).toBeTrue();
    component.togglePhotoSelection("photo-1");
    expect(component.selectedPhotoIds.has("photo-1")).toBeFalse();

    expect(
      component.candidateImageUrl({ photo: { id: "photo-1", thumbnailUrl: "thumb-url" } } as never)
    ).toBe("thumb-url");
    expect(component.candidateImageUrl({ photo: { id: "photo-2", fileUrl: "file-url" } } as never)).toBe(
      "file-url"
    );

    spyOn(component, "thumbUrlForId").and.returnValue("fallback-thumb");
    expect(component.candidateImageUrl({ photo: { id: "photo-3" } } as never)).toBe("fallback-thumb");
  });

  it("maps available photo and add failures", () => {
    api.getTimeline.and.returnValue(throwError(() => new Error("boom")));
    component.loadAvailablePhotos();
    expect(component.availableError).toBe("album.error.photosLoad");

    component.activeAlbum = album as never;
    component.selectedPhotoIds.add("photo-1");
    api.addImagesToAlbum.and.returnValue(throwError(() => new Error("boom")));
    component.addSelectedPhotos();
    expect(component.availableError).toBe("album.error.addFailed");
  });

  it("removes images and maps removal failures", () => {
    component.activeAlbum = album as never;
    component.albums = [album] as never;
    api.removeImageFromAlbum.and.returnValue(of({ album: { ...album, photoCount: 0 }, images: [] }));

    component.removeImage("photo-1");
    expect(api.removeImageFromAlbum).toHaveBeenCalledWith("a1", "photo-1");
    expect(component.albumImages).toEqual([]);
    expect(component.albums[0].photoCount).toBe(0);

    api.removeImageFromAlbum.and.returnValue(throwError(() => new Error("boom")));
    component.removeImage("photo-1");
    expect(component.panelError).toBe("album.error.removeFailed");
  });

  it("handles viewer navigation, media urls and cleanup", () => {
    component.albumImages = [
      { imageId: "photo-1", name: "Photo 1" },
      { imageId: "photo-2", name: "Photo 2" }
    ] as never;
    api.getPhotoFile.and.returnValue(of(new Blob(["file"])));
    api.getPhotoThumbnail.and.returnValue(of(new Blob(["thumb"])));

    component.openViewer(0);
    expect(component.viewerOpen).toBeTrue();
    expect(api.getPhotoFile).toHaveBeenCalledWith("photo-1");
    expect(component.viewerImageUrl()).toBe("blob:test");

    component.nextViewer();
    expect(component.viewerIndex).toBe(1);
    component.prevViewer();
    expect(component.viewerIndex).toBe(0);

    expect(component.thumbUrlForId("photo-1")).toBe("");
    expect(component.thumbUrlForId("photo-1")).toBe("blob:test");
    component.closeViewer();
    expect(component.viewerOpen).toBeFalse();

    component.ngOnDestroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });

  it("marks media load failures and formats photo labels", () => {
    api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("boom")));
    api.getPhotoFile.and.returnValue(throwError(() => new Error("boom")));

    expect(component.thumbUrlForId("missing-thumb")).toBe("");
    expect(component.fileUrlForId("missing-file")).toBe("");
    expect(component.photoLabel({ id: "p1", filename: "named.jpg" } as never, 0)).toBe("named.jpg");
    expect(component.photoLabel({ id: "p2", originalName: "original.jpg" } as never, 1)).toBe("original.jpg");
    expect(component.photoLabel({ id: "p3", title: "Title" } as never, 2)).toBe("Title");
    expect(component.photoLabel({ id: "p4" } as never, 3)).toBe("album.photoLabel");
  });

  it("opens and closes album sharing", () => {
    component.activeAlbum = album as never;

    component.openShare();
    expect(component.shareTargetType).toBe("album");
    expect(component.shareTargetId).toBe("a1");
    expect(component.shareTargetName).toBe("Album 1");
    expect(component.sharePanelOpen).toBeTrue();

    component.closeSharePanel();
    expect(component.shareTargetType).toBeNull();
    expect(component.shareTargetId).toBeNull();
    expect(component.shareTargetName).toBeNull();
  });

  it("generates AI candidates from search results and fallback demo photos", () => {
    component.activeAlbum = album as never;
    component.albumImages = [{ imageId: "photo-1" }] as never;
    component.aiKeywords = " Nature, city; nature ";
    api.searchPhotosByKeywords.and.returnValue(
      of({
        items: [
          { score: 0.9, matches: ["nature"], photo: { id: "photo-1", filename: "existing.jpg" } },
          { score: 0.8, matches: ["city"], photo: { id: "photo-2", filename: "city.jpg" } }
        ]
      })
    );

    component.generateAiCandidates();
    expect(api.searchPhotosByKeywords).toHaveBeenCalledWith(["nature", "city"], 160);
    expect(component.aiCandidates.length).toBe(1);
    expect(component.aiCandidates[0].photo.id).toBe("photo-2");
    expect(component.aiLoading).toBeFalse();

    api.searchPhotosByKeywords.and.returnValue(throwError(() => new Error("boom")));
    component.generateAiCandidates();
    expect(component.aiCandidates.length).toBeGreaterThan(0);
    expect(component.aiNotice).toBe("album.ai.fallbackDemo");
    expect(component.aiError).toBe("");
  });

  it("falls back to demo AI candidates when the search returns no items", () => {
    component.activeAlbum = album as never;
    component.aiKeywords = "Nature";
    api.searchPhotosByKeywords.and.returnValue(of({ items: undefined } as never));

    component.generateAiCandidates();

    expect(component.aiCandidates.length).toBeGreaterThan(0);
    expect(component.aiNotice).toBe("album.ai.fallbackDemo");
  });

  it("validates AI keywords and handles demo candidate keeps", () => {
    component.activeAlbum = album as never;
    component.aiKeywords = "x";
    component.generateAiCandidates();
    expect(component.aiError).toBe("album.ai.error.keywordsRequired");

    component.aiCandidates = [
      { score: 0.9, matches: ["demo"], photo: { id: "demo-1", filename: "demo.jpg" } as never }
    ] as never;
    component.swipeRight();
    expect(api.addImagesToAlbum).not.toHaveBeenCalled();
    jasmine.clock().tick(130);
    expect(component.aiLikeCount).toBe(1);
    expect(component.aiIndex).toBe(1);
  });

  it("maps AI add failures and exposes drag style/overlay values", () => {
    component.activeAlbum = album as never;
    component.aiCandidates = [
      { score: 0.9, matches: ["real"], photo: { id: "photo-real", filename: "real.jpg" } as never }
    ] as never;
    api.addImagesToAlbum.and.returnValue(throwError(() => new Error("boom")));

    component.swipeRight();
    expect(component.aiError).toBe("album.ai.error.addFailed");
    expect(component.aiDecisionLoading).toBeFalse();

    component.aiDragX = 60;
    expect(component.aiAddOverlayOpacity).toBe(0.5);
    component.aiDragX = -60;
    expect(component.aiSkipOverlayOpacity).toBe(0.5);
    expect(component.aiCardStyle().transform).toContain("translate(-60px");
  });

  it("handles sparse AI candidates, dragging transitions and empty add responses", () => {
    component.aiCandidates = [undefined as never];
    expect(component.currentAiCandidate()).toBeNull();

    (component as unknown as { aiDragging: boolean }).aiDragging = true;
    expect(component.aiCardStyle().transition).toBe("none");

    component.activeAlbum = album as never;
    (component as unknown as { aiDragging: boolean }).aiDragging = false;
    component.aiCandidates = [
      { score: 0.9, matches: ["real"], photo: { id: "photo-real", filename: "real.jpg" } as never }
    ] as never;
    api.addImagesToAlbum.and.returnValue(of({ album: { ...album, photoCount: 2 }, images: undefined } as never));

    component.swipeRight();
    jasmine.clock().tick(130);

    expect(component.albumImages).toEqual([]);
  });

  it("ignores AI swipes and pointer events when disabled or mismatched", () => {
    component.aiCandidates = [
      { score: 0.9, matches: ["real"], photo: { id: "photo-real", filename: "real.jpg" } as never }
    ] as never;

    component.aiLoading = true;
    component.swipeLeft();
    expect(component.aiIndex).toBe(0);

    component.aiLoading = false;
    component.activeAlbum = album as never;
    component.aiDecisionLoading = true;
    component.swipeRight();
    expect(api.addImagesToAlbum).not.toHaveBeenCalled();

    component.aiDecisionLoading = false;
    component.aiCandidates = [];
    component.swipeLeft();
    component.swipeRight();
    expect(api.addImagesToAlbum).not.toHaveBeenCalled();

    component.aiSwipeDirection = "right";
    expect(component.aiAddOverlayOpacity).toBe(1);
    component.aiSwipeDirection = "left";
    expect(component.aiSkipOverlayOpacity).toBe(1);

    component.aiLoading = true;
    component.onAiPointerDown({ pointerId: 1, clientX: 10, clientY: 20 } as PointerEvent);
    component.aiLoading = false;
    component.onAiPointerMove({ pointerId: 2, clientX: 50, clientY: 20 } as PointerEvent);
    expect(component.aiDragX).toBe(0);
    component.onAiPointerUp({ pointerId: 2, clientX: 50, clientY: 20 } as PointerEvent);
    expect(component.aiDragX).toBe(0);
  });

  it("releases AI pointer capture and resets a below-threshold drag", () => {
    component.aiCandidates = [
      { score: 0.9, matches: ["real"], photo: { id: "photo-real", filename: "real.jpg" } as never }
    ] as never;
    const target = {
      setPointerCapture: jasmine.createSpy("setPointerCapture"),
      hasPointerCapture: jasmine.createSpy("hasPointerCapture").and.returnValue(true),
      releasePointerCapture: jasmine.createSpy("releasePointerCapture")
    };

    component.onAiPointerDown({ pointerId: 1, clientX: 100, clientY: 100, currentTarget: target } as never);
    component.onAiPointerMove({ pointerId: 1, clientX: 150, clientY: 100 } as PointerEvent);
    component.onAiPointerUp({ pointerId: 1, clientX: 150, clientY: 100, currentTarget: target } as never);

    expect(target.setPointerCapture).toHaveBeenCalledWith(1);
    expect(target.hasPointerCapture).toHaveBeenCalledWith(1);
    expect(target.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(component.aiDragX).toBe(0);
    expect(component.aiDragY).toBe(0);
  });
});
