import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { skip, take } from "rxjs/operators";
import { GlobalAudioPlayerService } from "./global-audio-player.service";

class FakeAudio {
  src = "";
  preload = "";
  volume = 1;
  muted = false;
  paused = true;
  currentTime = 0;
  duration = 0;
  load = jasmine.createSpy("load");
  play = jasmine.createSpy("play").and.callFake(() => {
    this.paused = false;
    this.dispatch("play");
    return Promise.resolve();
  });
  pause = jasmine.createSpy("pause").and.callFake(() => {
    this.paused = true;
    this.dispatch("pause");
  });

  private listeners = new Map<string, Array<() => void>>();

  addEventListener(event: string, callback: () => void) {
    const callbacks = this.listeners.get(event) ?? [];
    callbacks.push(callback);
    this.listeners.set(event, callbacks);
  }

  removeAttribute(name: string) {
    if (name === "src") {
      this.src = "";
    }
  }

  dispatch(event: string) {
    for (const callback of this.listeners.get(event) ?? []) {
      callback();
    }
  }
}

describe("GlobalAudioPlayerService", () => {
  let originalAudio: typeof Audio;
  let fakeAudio: FakeAudio;

  beforeEach(() => {
    originalAudio = globalThis.Audio;
    fakeAudio = new FakeAudio();
    globalThis.Audio = function MockAudio() {
      return fakeAudio as unknown as HTMLAudioElement;
    } as unknown as typeof Audio;

    TestBed.configureTestingModule({
      providers: [GlobalAudioPlayerService]
    });
  });

  afterEach(() => {
    globalThis.Audio = originalAudio;
  });

  it("initializes the backing audio element", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);
    const state = await firstValueFrom(service.state$.pipe(take(1)));

    expect(fakeAudio.preload).toBe("metadata");
    expect(fakeAudio.volume).toBe(1);
    expect(state.hasTrack).toBeFalse();
  });

  it("loads a track and autoplays by default", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);
    const statePromise = firstValueFrom(service.state$.pipe(skip(2), take(1)));

    service.load("/song.mp3", "Track 1");

    const state = await statePromise;

    expect(fakeAudio.src).toBe("/song.mp3");
    expect(fakeAudio.load).toHaveBeenCalled();
    expect(fakeAudio.play).toHaveBeenCalled();
    expect(service.currentUrl()).toBe("/song.mp3");
    expect(state.title).toBe("Track 1");
    expect(state.playing).toBeTrue();
  });

  it("can load without autoplay", () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    service.load("/song.mp3", "Track 1", false);

    expect(fakeAudio.play).not.toHaveBeenCalled();
  });

  it("toggles playback based on the paused state", () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    fakeAudio.paused = true;
    service.togglePlayback();
    expect(fakeAudio.play).toHaveBeenCalledTimes(1);

    fakeAudio.paused = false;
    service.togglePlayback();
    expect(fakeAudio.pause).toHaveBeenCalledTimes(1);
  });

  it("restarts from the beginning and plays again", () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    fakeAudio.currentTime = 12;
    service.restart();

    expect(fakeAudio.currentTime).toBe(0);
    expect(fakeAudio.play).toHaveBeenCalled();
  });

  it("seeks and jumps within valid bounds", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);
    const statePromise = firstValueFrom(service.state$.pipe(skip(2), take(1)));

    fakeAudio.currentTime = 5;
    service.seek(8);
    fakeAudio.duration = 10;
    service.jump(10);

    const state = await statePromise;

    expect(fakeAudio.currentTime).toBe(10);
    expect(state.currentTime).toBe(10);
  });

  it("updates mute and volume safely", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);
    const statePromise = firstValueFrom(service.state$.pipe(skip(2), take(1)));

    service.setMuted(true);
    service.setVolume(2);

    const state = await statePromise;

    expect(fakeAudio.muted).toBeFalse();
    expect(fakeAudio.volume).toBe(1);
    expect(state.muted).toBeFalse();
  });

  it("toggles mute and clamps invalid volume values", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    service.toggleMute();
    service.setVolume(Number.NaN);

    const state = await firstValueFrom(service.state$.pipe(take(1)));

    expect(fakeAudio.muted).toBeTrue();
    expect(fakeAudio.volume).toBe(0);
    expect(state.muted).toBeTrue();
    expect(state.volume).toBe(0);
  });

  it("seeks from empty values and jumps when duration is unavailable", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    fakeAudio.currentTime = 5;
    fakeAudio.duration = Number.NaN;
    service.seek(0);
    service.jump(10);

    const state = await firstValueFrom(service.state$.pipe(take(1)));

    expect(fakeAudio.currentTime).toBe(10);
    expect(state.currentTime).toBe(10);
  });

  it("clears the current track and resets state", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    service.load("/song.mp3", "Track 1", false);
    const statePromise = firstValueFrom(service.state$.pipe(skip(2), take(1)));
    service.clear();

    const state = await statePromise;

    expect(fakeAudio.pause).toHaveBeenCalled();
    expect(fakeAudio.src).toBe("");
    expect(fakeAudio.load).toHaveBeenCalledTimes(2);
    expect(state.hasTrack).toBeFalse();
    expect(state.playing).toBeFalse();
  });

  it("reflects audio events into the public state and emits ended", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);
    const endedPromise = firstValueFrom(service.ended$);

    fakeAudio.currentTime = 17;
    fakeAudio.dispatch("timeupdate");
    fakeAudio.duration = 120;
    fakeAudio.dispatch("loadedmetadata");
    fakeAudio.muted = true;
    fakeAudio.volume = 0.3;
    fakeAudio.dispatch("volumechange");
    fakeAudio.dispatch("ended");

    await expectAsync(endedPromise).toBeResolved();

    const state = await firstValueFrom(service.state$.pipe(take(1)));

    expect(state.currentTime).toBe(17);
    expect(state.duration).toBe(120);
    expect(state.muted).toBeTrue();
    expect(state.volume).toBe(0.3);
    expect(state.playing).toBeFalse();
  });

  it("falls back to zero for empty media event values and clears playing on error", async () => {
    const service = TestBed.inject(GlobalAudioPlayerService);

    fakeAudio.dispatch("play");
    fakeAudio.currentTime = 0;
    fakeAudio.dispatch("timeupdate");
    fakeAudio.duration = 0;
    fakeAudio.dispatch("loadedmetadata");
    fakeAudio.dispatch("error");

    const state = await firstValueFrom(service.state$.pipe(take(1)));

    expect(state.currentTime).toBe(0);
    expect(state.duration).toBe(0);
    expect(state.playing).toBeFalse();
  });
});
