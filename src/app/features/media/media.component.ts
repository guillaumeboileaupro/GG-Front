import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnDestroy, ViewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { I18nService } from "../../core/utils/i18n.service";

type MediaEntry = {
  id: number;
  title: string;
  url: string;
  sourceType: "url" | "file";
  mime?: string;
  size?: number;
  objectUrl?: boolean;
};

@Component({
  selector: "app-media",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./media.component.html",
  styleUrls: ["./media.component.css"]
})
export class MediaComponent implements OnDestroy {
  @ViewChild("audioPlayer") audioPlayer?: ElementRef<HTMLAudioElement>;
  @ViewChild("videoPlayer") videoPlayer?: ElementRef<HTMLVideoElement>;

  audioInput = "";
  videoInput = "";

  audioUrl = "";
  videoUrl = "";

  audioError = "";
  videoError = "";

  audioSource = "";
  videoSource = "";
  audioMeta = "";
  videoMeta = "";

  audioMuted = false;
  videoMuted = false;
  audioRate = 1;
  videoRate = 1;
  audioVolume = 1;
  videoVolume = 1;

  audioDragOver = false;
  videoDragOver = false;

  audioCurrentTime = 0;
  audioDuration = 0;
  videoCurrentTime = 0;
  videoDuration = 0;

  audioPlaylist: MediaEntry[] = [];
  videoPlaylist: MediaEntry[] = [];

  currentAudioId: number | null = null;
  currentVideoId: number | null = null;

  private objectUrls = new Set<string>();
  private nextId = 1;

  constructor(public i18n: I18nService) {}

  ngOnDestroy(): void {
    this.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.objectUrls.clear();
  }

  applyAudioUrl() {
    const raw = this.audioInput.trim();
    if (!raw) {
      this.audioError = this.i18n.t("media.error.invalidUrl");
      return;
    }
    if (!this.isValidUrl(raw)) {
      this.audioError = this.i18n.t("media.error.invalidUrl");
      return;
    }

    const entry = this.createEntryFromUrl(raw);
    this.audioPlaylist = [entry, ...this.audioPlaylist];
    this.selectAudio(entry);
    this.audioInput = "";
  }

  applyVideoUrl() {
    const raw = this.videoInput.trim();
    if (!raw) {
      this.videoError = this.i18n.t("media.error.invalidUrl");
      return;
    }
    if (!this.isValidUrl(raw)) {
      this.videoError = this.i18n.t("media.error.invalidUrl");
      return;
    }

    const entry = this.createEntryFromUrl(raw);
    this.videoPlaylist = [entry, ...this.videoPlaylist];
    this.selectVideo(entry);
    this.videoInput = "";
  }

  onAudioFileChange(event: Event) {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file) return;
    const entry = this.createEntryFromFile(file);
    this.audioPlaylist = [entry, ...this.audioPlaylist];
    this.selectAudio(entry);
  }

  onVideoFileChange(event: Event) {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file) return;
    const entry = this.createEntryFromFile(file);
    this.videoPlaylist = [entry, ...this.videoPlaylist];
    this.selectVideo(entry);
  }

  onAudioDragOver(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = true;
  }

  onAudioDragLeave(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = false;
  }

  onAudioDrop(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    const entry = this.createEntryFromFile(file);
    this.audioPlaylist = [entry, ...this.audioPlaylist];
    this.selectAudio(entry);
  }

  onVideoDragOver(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = true;
  }

  onVideoDragLeave(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = false;
  }

  onVideoDrop(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    const entry = this.createEntryFromFile(file);
    this.videoPlaylist = [entry, ...this.videoPlaylist];
    this.selectVideo(entry);
  }

  selectAudio(entry: MediaEntry) {
    this.currentAudioId = entry.id;
    this.audioError = "";
    this.audioUrl = entry.url;
    this.audioSource = entry.sourceType === "file" ? entry.title : this.i18n.t("media.source.url");
    this.audioMeta = this.buildMeta(entry);
    this.audioCurrentTime = 0;
    this.audioDuration = 0;
  }

  selectVideo(entry: MediaEntry) {
    this.currentVideoId = entry.id;
    this.videoError = "";
    this.videoUrl = entry.url;
    this.videoSource = entry.sourceType === "file" ? entry.title : this.i18n.t("media.source.url");
    this.videoMeta = this.buildMeta(entry);
    this.videoCurrentTime = 0;
    this.videoDuration = 0;
  }

  removeAudio(entry: MediaEntry) {
    this.audioPlaylist = this.audioPlaylist.filter((x) => x.id !== entry.id);
    this.revokeEntry(entry);
    if (this.currentAudioId === entry.id) {
      const next = this.audioPlaylist[0];
      if (next) this.selectAudio(next);
      else this.clearAudio();
    }
  }

  removeVideo(entry: MediaEntry) {
    this.videoPlaylist = this.videoPlaylist.filter((x) => x.id !== entry.id);
    this.revokeEntry(entry);
    if (this.currentVideoId === entry.id) {
      const next = this.videoPlaylist[0];
      if (next) this.selectVideo(next);
      else this.clearVideo();
    }
  }

  clearAudio() {
    this.currentAudioId = null;
    this.audioUrl = "";
    this.audioError = "";
    this.audioSource = "";
    this.audioMeta = "";
    this.audioCurrentTime = 0;
    this.audioDuration = 0;
  }

  clearVideo() {
    this.currentVideoId = null;
    this.videoUrl = "";
    this.videoError = "";
    this.videoSource = "";
    this.videoMeta = "";
    this.videoCurrentTime = 0;
    this.videoDuration = 0;
  }

  toggleAudioPlayback() {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    if (player.paused) void player.play();
    else player.pause();
  }

  toggleVideoPlayback() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    if (player.paused) void player.play();
    else player.pause();
  }

  restartAudio() {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = 0;
    void player.play();
  }

  restartVideo() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = 0;
    void player.play();
  }

  toggleAudioMute() {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    player.muted = !player.muted;
    this.audioMuted = player.muted;
    if (!player.muted && this.audioVolume === 0) {
      this.setAudioVolume(0.5);
    }
  }

  toggleVideoMute() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    player.muted = !player.muted;
    this.videoMuted = player.muted;
    if (!player.muted && this.videoVolume === 0) {
      this.setVideoVolume(0.5);
    }
  }

  setAudioRate(value: string) {
    const rate = Number(value) || 1;
    this.audioRate = rate;
    const player = this.audioPlayer?.nativeElement;
    if (player) player.playbackRate = rate;
  }

  setVideoRate(value: string) {
    const rate = Number(value) || 1;
    this.videoRate = rate;
    const player = this.videoPlayer?.nativeElement;
    if (player) player.playbackRate = rate;
  }

  setAudioVolume(value: string | number) {
    const volume = Math.min(1, Math.max(0, Number(value) || 0));
    this.audioVolume = volume;
    const player = this.audioPlayer?.nativeElement;
    if (player) {
      player.volume = volume;
      if (volume > 0 && player.muted) {
        player.muted = false;
      }
      this.audioMuted = player.muted || volume === 0;
    }
  }

  setVideoVolume(value: string | number) {
    const volume = Math.min(1, Math.max(0, Number(value) || 0));
    this.videoVolume = volume;
    const player = this.videoPlayer?.nativeElement;
    if (player) {
      player.volume = volume;
      if (volume > 0 && player.muted) {
        player.muted = false;
      }
      this.videoMuted = player.muted || volume === 0;
    }
  }

  onAudioMetadata() {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    this.audioDuration = player.duration || 0;
    player.volume = this.audioVolume;
    player.playbackRate = this.audioRate;
    player.muted = this.audioMuted || this.audioVolume === 0;
    this.audioMuted = player.muted;
    this.audioError = "";
  }

  onVideoMetadata() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    this.videoDuration = player.duration || 0;
    player.volume = this.videoVolume;
    player.playbackRate = this.videoRate;
    player.muted = this.videoMuted || this.videoVolume === 0;
    this.videoMuted = player.muted;
    this.videoError = "";
  }

  onAudioTimeUpdate() {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    this.audioCurrentTime = player.currentTime || 0;
  }

  onVideoTimeUpdate() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    this.videoCurrentTime = player.currentTime || 0;
  }

  seekAudio(value: string) {
    const next = Number(value) || 0;
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = next;
    this.audioCurrentTime = next;
  }

  seekVideo(value: string) {
    const next = Number(value) || 0;
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = next;
    this.videoCurrentTime = next;
  }

  jumpAudio(deltaSeconds: number) {
    const player = this.audioPlayer?.nativeElement;
    if (!player) return;
    const duration = Number.isFinite(player.duration) ? player.duration : this.audioDuration;
    const next = Math.min(Math.max(player.currentTime + deltaSeconds, 0), duration || Number.MAX_SAFE_INTEGER);
    player.currentTime = next;
    this.audioCurrentTime = next;
  }

  jumpVideo(deltaSeconds: number) {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    const duration = Number.isFinite(player.duration) ? player.duration : this.videoDuration;
    const next = Math.min(Math.max(player.currentTime + deltaSeconds, 0), duration || Number.MAX_SAFE_INTEGER);
    player.currentTime = next;
    this.videoCurrentTime = next;
  }

  onAudioError() {
    this.audioError = this.i18n.t("media.error.unreadable");
  }

  onVideoError() {
    this.videoError = this.i18n.t("media.error.unreadable");
  }

  openVideoFullscreen() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    if (player.requestFullscreen) {
      void player.requestFullscreen();
    }
  }

  formatDuration(seconds: number) {
    if (!isFinite(seconds) || seconds <= 0) return "00:00";
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  isCurrentAudio(entry: MediaEntry) {
    return this.currentAudioId === entry.id;
  }

  isCurrentVideo(entry: MediaEntry) {
    return this.currentVideoId === entry.id;
  }

  private createEntryFromUrl(url: string): MediaEntry {
    const title = this.titleFromUrl(url);
    return {
      id: this.nextId++,
      title,
      url,
      sourceType: "url"
    };
  }

  private createEntryFromFile(file: File): MediaEntry {
    const url = URL.createObjectURL(file);
    this.objectUrls.add(url);
    return {
      id: this.nextId++,
      title: file.name,
      url,
      sourceType: "file",
      mime: file.type,
      size: file.size,
      objectUrl: true
    };
  }

  private buildMeta(entry: MediaEntry): string {
    if (entry.sourceType === "url") return "";
    return this.i18n.t("media.meta.file", undefined, {
      type: entry.mime || "media",
      size: this.formatSize(entry.size || 0)
    });
  }

  private revokeEntry(entry: MediaEntry) {
    if (!entry.objectUrl) return;
    if (!this.objectUrls.has(entry.url)) return;
    URL.revokeObjectURL(entry.url);
    this.objectUrls.delete(entry.url);
  }

  private titleFromUrl(url: string): string {
    try {
      const pathname = new URL(url).pathname;
      const maybe = decodeURIComponent(pathname.split("/").filter(Boolean).pop() || "").trim();
      return maybe || url;
    } catch {
      return url;
    }
  }

  private isValidUrl(value: string): boolean {
    return /^(https?:\/\/|blob:|data:|\/|\.\/|\.\.\/)/i.test(value);
  }

  private formatSize(size: number) {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}
