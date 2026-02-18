import { Injectable } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";

type GlobalAudioState = {
  src: string;
  title: string;
  playing: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  volume: number;
  hasTrack: boolean;
};

@Injectable({ providedIn: "root" })
export class GlobalAudioPlayerService {
  private readonly audio = new Audio();
  private readonly stateSubject = new BehaviorSubject<GlobalAudioState>({
    src: "",
    title: "",
    playing: false,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1,
    hasTrack: false
  });

  readonly state$ = this.stateSubject.asObservable();
  readonly ended$ = new Subject<void>();

  constructor() {
    this.audio.preload = "metadata";
    this.audio.volume = 1;
    this.bindEvents();
  }

  currentUrl() {
    return this.stateSubject.value.src;
  }

  load(src: string, title: string, autoplay = true) {
    this.audio.src = src;
    this.audio.load();
    this.patchState({
      src,
      title,
      hasTrack: !!src,
      currentTime: 0,
      duration: 0
    });
    if (autoplay) {
      void this.play();
    }
  }

  play() {
    return this.audio.play();
  }

  pause() {
    this.audio.pause();
  }

  togglePlayback() {
    if (this.audio.paused) {
      void this.play();
    } else {
      this.pause();
    }
  }

  restart() {
    this.audio.currentTime = 0;
    void this.play();
  }

  seek(seconds: number) {
    this.audio.currentTime = Math.max(0, seconds || 0);
    this.patchState({ currentTime: this.audio.currentTime });
  }

  jump(deltaSeconds: number) {
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : Number.MAX_SAFE_INTEGER;
    const next = Math.min(Math.max(this.audio.currentTime + deltaSeconds, 0), duration);
    this.audio.currentTime = next;
    this.patchState({ currentTime: next });
  }

  setMuted(muted: boolean) {
    this.audio.muted = muted;
    this.patchState({ muted: this.audio.muted });
  }

  toggleMute() {
    this.setMuted(!this.audio.muted);
  }

  setVolume(volume: number) {
    const safe = Math.min(1, Math.max(0, Number(volume) || 0));
    this.audio.volume = safe;
    if (safe > 0 && this.audio.muted) {
      this.audio.muted = false;
    }
    this.patchState({ volume: this.audio.volume, muted: this.audio.muted });
  }

  clear() {
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
    this.patchState({
      src: "",
      title: "",
      hasTrack: false,
      currentTime: 0,
      duration: 0,
      playing: false
    });
  }

  private bindEvents() {
    this.audio.addEventListener("timeupdate", () => {
      this.patchState({ currentTime: this.audio.currentTime || 0 });
    });
    this.audio.addEventListener("loadedmetadata", () => {
      this.patchState({ duration: this.audio.duration || 0 });
    });
    this.audio.addEventListener("play", () => this.patchState({ playing: true }));
    this.audio.addEventListener("pause", () => this.patchState({ playing: false }));
    this.audio.addEventListener("ended", () => {
      this.patchState({ playing: false });
      this.ended$.next();
    });
    this.audio.addEventListener("volumechange", () => {
      this.patchState({ volume: this.audio.volume, muted: this.audio.muted });
    });
    this.audio.addEventListener("error", () => this.patchState({ playing: false }));
  }

  private patchState(patch: Partial<GlobalAudioState>) {
    this.stateSubject.next({ ...this.stateSubject.value, ...patch });
  }
}

