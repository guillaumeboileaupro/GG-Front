/// <reference types="jasmine" />
import { of } from "rxjs";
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
