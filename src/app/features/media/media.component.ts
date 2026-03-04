import { CommonModule } from "@angular/common";
import { HttpEventType, HttpResponse } from "@angular/common/http";
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { filter, firstValueFrom, Subscription } from "rxjs";
import { ApiService } from "../../core/api/api.service";
import { GlobalAudioPlayerService } from "../../core/media/global-audio-player.service";
import { I18nService } from "../../core/utils/i18n.service";

type MediaEntry = {
  id: number;
  title: string;
  url: string;
  sourceType: "url" | "file" | "drive";
  mime?: string;
  size?: number;
  objectUrl?: boolean;
  driveFileId?: string;
};

type ZipMediaCandidate = {
  name: string;
  ext: string;
  size: number;
  mime: string;
  data: Uint8Array;
  selected: boolean;
};

@Component({
  selector: "app-media",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./media.component.html",
  styleUrls: ["./media.component.css"]
})
export class MediaComponent implements OnInit, OnDestroy {
  @ViewChild("videoPlayer") videoPlayer?: ElementRef<HTMLVideoElement>;

  audioInput = "";
  videoInput = "";

  audioUrl = "";
  videoUrl = "";

  audioError = "";
  videoError = "";
  videoSoundNotice = "";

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
  zipPickerOpen = false;
  zipPickerKind: "audio" | "video" = "audio";
  zipPickerTitle = "";
  zipPickerEntries: ZipMediaCandidate[] = [];

  private objectUrls = new Set<string>();
  private nextId = 1;
  private audioSub?: Subscription;
  private audioEndedSub?: Subscription;
  private readonly audioExtensions = new Set(["mp3", "wav", "ogg", "oga", "m4a", "aac", "flac", "opus", "webm", "weba", "mpga"]);
  private readonly videoExtensions = new Set(["mp4", "webm", "mkv", "mov", "avi", "m4v", "ogv"]);

  constructor(
    private api: ApiService,
    private globalAudio: GlobalAudioPlayerService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.audioSub = this.globalAudio.state$.subscribe((state) => {
      this.audioUrl = state.src;
      this.audioSource = state.title;
      this.audioCurrentTime = state.currentTime;
      this.audioDuration = state.duration;
      this.audioMuted = state.muted;
      this.audioVolume = state.volume;
      if (!state.src) {
        this.currentAudioId = null;
      } else {
        const current = this.audioPlaylist.find((entry) => entry.url === state.src);
        this.currentAudioId = current?.id ?? this.currentAudioId;
      }
    });
    this.audioEndedSub = this.globalAudio.ended$.subscribe(() => this.playNextAudio());
    this.loadDriveMedia();
  }

  ngOnDestroy(): void {
    const keepAudioUrl = this.globalAudio.currentUrl();
    this.objectUrls.forEach((url) => {
      if (url === keepAudioUrl) return;
      URL.revokeObjectURL(url);
    });
    this.objectUrls.clear();
    this.audioSub?.unsubscribe();
    this.audioEndedSub?.unsubscribe();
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

  async onAudioFileChange(event: Event) {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file) return;
    await this.importToPlaylist([file], "audio");
  }

  async onVideoFileChange(event: Event) {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file) return;
    await this.importToPlaylist([file], "video");
  }

  onAudioDragOver(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = true;
  }

  onAudioDragLeave(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = false;
  }

  async onAudioDrop(event: DragEvent) {
    event.preventDefault();
    this.audioDragOver = false;
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
    await this.importToPlaylist(files, "audio");
  }

  onVideoDragOver(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = true;
  }

  onVideoDragLeave(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = false;
  }

  async onVideoDrop(event: DragEvent) {
    event.preventDefault();
    this.videoDragOver = false;
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
    await this.importToPlaylist(files, "video");
  }

  selectAudio(entry: MediaEntry) {
    this.currentAudioId = entry.id;
    this.audioError = "";
    this.audioSource = entry.title;
    this.audioMeta = this.buildMeta(entry);
    if (entry.driveFileId && !entry.url) {
      void this.loadDriveEntryUrl(entry, "audio");
      return;
    }
    this.globalAudio.load(entry.url, entry.title, true);
  }

  selectVideo(entry: MediaEntry) {
    this.currentVideoId = entry.id;
    this.videoError = "";
    this.videoSoundNotice = "";
    if (entry.driveFileId && !entry.url) {
      void this.loadDriveEntryUrl(entry, "video");
      return;
    }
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

  clearAudioPlaylist() {
    this.audioPlaylist.forEach((entry) => this.revokeEntry(entry));
    this.audioPlaylist = [];
    this.clearAudio();
  }

  clearVideoPlaylist() {
    this.videoPlaylist.forEach((entry) => this.revokeEntry(entry));
    this.videoPlaylist = [];
    this.clearVideo();
  }

  moveAudioEntry(entry: MediaEntry, delta: number) {
    const index = this.audioPlaylist.findIndex((item) => item.id === entry.id);
    if (index < 0) return;
    const target = index + delta;
    if (target < 0 || target >= this.audioPlaylist.length) return;
    const copy = [...this.audioPlaylist];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    this.audioPlaylist = copy;
  }

  moveVideoEntry(entry: MediaEntry, delta: number) {
    const index = this.videoPlaylist.findIndex((item) => item.id === entry.id);
    if (index < 0) return;
    const target = index + delta;
    if (target < 0 || target >= this.videoPlaylist.length) return;
    const copy = [...this.videoPlaylist];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    this.videoPlaylist = copy;
  }

  playPrevAudio() {
    this.playRelativeAudio(-1);
  }

  playNextAudio() {
    this.playRelativeAudio(1);
  }

  playPrevVideo() {
    this.playRelativeVideo(-1);
  }

  playNextVideo() {
    this.playRelativeVideo(1);
  }

  clearAudio() {
    this.currentAudioId = null;
    this.audioError = "";
    this.audioMeta = "";
    this.globalAudio.clear();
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
    this.globalAudio.togglePlayback();
  }

  toggleVideoPlayback() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    if (player.paused) {
      this.ensureVideoSound(player);
      void player.play();
    }
    else player.pause();
  }

  restartAudio() {
    this.globalAudio.restart();
  }

  restartVideo() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = 0;
    this.ensureVideoSound(player);
    void player.play();
  }

  toggleAudioMute() {
    this.globalAudio.toggleMute();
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
  }

  setVideoRate(value: string) {
    const rate = Number(value) || 1;
    this.videoRate = rate;
    const player = this.videoPlayer?.nativeElement;
    if (player) player.playbackRate = rate;
  }

  setAudioVolume(value: string | number) {
    const volume = Math.min(1, Math.max(0, Number(value) || 0));
    this.globalAudio.setVolume(volume);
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

  onAudioMetadata() {}

  onVideoMetadata() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    this.videoDuration = player.duration || 0;
    this.ensureVideoSound(player);
    player.playbackRate = this.videoRate;
    this.videoMuted = player.muted;
    this.videoError = "";
    this.refreshVideoSoundNotice(player);
  }

  onAudioTimeUpdate() {}

  onVideoTimeUpdate() {
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    this.videoCurrentTime = player.currentTime || 0;
    if (!this.videoSoundNotice) {
      this.refreshVideoSoundNotice(player);
    }
  }

  onAudioEnded() {}

  onVideoEnded() {
    this.playNextVideo();
  }

  seekAudio(value: string) {
    const next = Number(value) || 0;
    this.globalAudio.seek(next);
  }

  seekVideo(value: string) {
    const next = Number(value) || 0;
    const player = this.videoPlayer?.nativeElement;
    if (!player) return;
    player.currentTime = next;
    this.videoCurrentTime = next;
  }

  jumpAudio(deltaSeconds: number) {
    this.globalAudio.jump(deltaSeconds);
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

  private async importToPlaylist(files: File[], kind: "audio" | "video"): Promise<void> {
    const imported: MediaEntry[] = [];
    const uploadPairs: Array<{ file: File; entry: MediaEntry }> = [];
    const errors: string[] = [];
    const zipCandidates: ZipMediaCandidate[] = [];

    for (const file of files) {
      if (this.isZipFile(file)) {
        try {
          const zippedEntries = await this.extractEntriesFromZip(file, kind);
          if (!zippedEntries.length) {
            errors.push(kind === "audio" ? this.i18n.t("media.error.zipNoAudio") : this.i18n.t("media.error.zipNoVideo"));
          } else {
            zipCandidates.push(...zippedEntries);
          }
        } catch {
          errors.push(this.i18n.t("media.error.zipUnreadable"));
        }
        continue;
      }

      if ((kind === "audio" && this.isAudioFile(file)) || (kind === "video" && this.isVideoFile(file))) {
        const entry = this.createEntryFromFile(file);
        imported.push(entry);
        uploadPairs.push({ file, entry });
      }
    }

    if (zipCandidates.length) {
      this.openZipPicker(kind, zipCandidates);
    }

    if (imported.length) {
      if (kind === "audio") {
        this.audioPlaylist = [...imported, ...this.audioPlaylist];
        this.selectAudio(imported[0]);
      } else {
        this.videoPlaylist = [...imported, ...this.videoPlaylist];
        this.selectVideo(imported[0]);
      }
      void this.syncEntriesToDrive(uploadPairs, kind);
    } else if (!errors.length) {
      errors.push(kind === "audio" ? this.i18n.t("media.error.noCompatibleAudio") : this.i18n.t("media.error.noCompatibleVideo"));
    }

    if (errors.length) {
      if (kind === "audio") this.audioError = errors[0];
      else this.videoError = errors[0];
    }
  }

  closeZipPicker() {
    this.zipPickerOpen = false;
    this.zipPickerEntries = [];
  }

  zipAllSelected() {
    return this.zipPickerEntries.length > 0 && this.zipPickerEntries.every((entry) => entry.selected);
  }

  toggleZipAll(selected: boolean) {
    this.zipPickerEntries = this.zipPickerEntries.map((entry) => ({ ...entry, selected }));
  }

  selectedZipCount() {
    return this.zipPickerEntries.filter((entry) => entry.selected).length;
  }

  confirmZipImport() {
    const selected = this.zipPickerEntries.filter((entry) => entry.selected);
    if (!selected.length) {
      if (this.zipPickerKind === "audio") this.audioError = this.i18n.t("media.error.zipNoSelection");
      else this.videoError = this.i18n.t("media.error.zipNoSelection");
      return;
    }
    const uploadPairs: Array<{ file: File; entry: MediaEntry }> = [];
    const imported = selected.map((entry) => {
      const blob = new Blob([entry.data], { type: entry.mime });
      const mediaFile = new File([blob], entry.name, { type: entry.mime });
      const mediaEntry = this.createEntryFromFile(mediaFile);
      uploadPairs.push({ file: mediaFile, entry: mediaEntry });
      return mediaEntry;
    });
    if (this.zipPickerKind === "audio") {
      this.audioPlaylist = [...imported, ...this.audioPlaylist];
      this.selectAudio(imported[0]);
      this.audioError = "";
    } else {
      this.videoPlaylist = [...imported, ...this.videoPlaylist];
      this.selectVideo(imported[0]);
      this.videoError = "";
    }
    void this.syncEntriesToDrive(uploadPairs, this.zipPickerKind);
    this.closeZipPicker();
  }

  private openZipPicker(kind: "audio" | "video", entries: ZipMediaCandidate[]) {
    this.zipPickerKind = kind;
    this.zipPickerTitle = kind === "audio" ? this.i18n.t("media.zip.titleAudio") : this.i18n.t("media.zip.titleVideo");
    this.zipPickerEntries = entries;
    this.zipPickerOpen = true;
  }

  private async extractEntriesFromZip(file: File, kind: "audio" | "video"): Promise<ZipMediaCandidate[]> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const zipEntries = await this.readZipEntries(bytes);
    const entries: ZipMediaCandidate[] = [];
    for (const zipEntry of zipEntries) {
      const name = zipEntry.name.split("/").pop() || zipEntry.name;
      const ext = this.fileExtension(name);
      const isMatch = kind === "audio" ? this.audioExtensions.has(ext) : this.videoExtensions.has(ext);
      if (!isMatch) continue;
      entries.push({
        name,
        ext,
        size: zipEntry.data.byteLength,
        mime: this.guessMime(ext, kind),
        data: zipEntry.data,
        selected: true
      });
    }
    return entries;
  }

  private async readZipEntries(bytes: Uint8Array): Promise<Array<{ name: string; data: Uint8Array }>> {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const eocdOffset = this.findEocdOffset(bytes);
    if (eocdOffset < 0) throw new Error("EOCD not found");

    const centralDirectorySize = view.getUint32(eocdOffset + 12, true);
    const centralDirectoryOffset = view.getUint32(eocdOffset + 16, true);
    const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize;
    const decoder = new TextDecoder("utf-8");

    const out: Array<{ name: string; data: Uint8Array }> = [];
    let p = centralDirectoryOffset;
    while (p + 46 <= centralDirectoryEnd && p + 46 <= bytes.length) {
      const sig = view.getUint32(p, true);
      if (sig !== 0x02014b50) break;

      const method = view.getUint16(p + 10, true);
      const compressedSize = view.getUint32(p + 20, true);
      const fileNameLength = view.getUint16(p + 28, true);
      const extraLength = view.getUint16(p + 30, true);
      const commentLength = view.getUint16(p + 32, true);
      const localHeaderOffset = view.getUint32(p + 42, true);

      const nameStart = p + 46;
      const nameEnd = nameStart + fileNameLength;
      if (nameEnd > bytes.length) break;
      const name = decoder.decode(bytes.slice(nameStart, nameEnd));
      const isDir = name.endsWith("/");
      if (!isDir) {
        const localSig = view.getUint32(localHeaderOffset, true);
        if (localSig !== 0x04034b50) throw new Error("Invalid local header");
        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const dataEnd = dataStart + compressedSize;
        if (dataEnd > bytes.length) throw new Error("Invalid entry range");

        const compressed = bytes.slice(dataStart, dataEnd);
        let data: Uint8Array;
        if (method === 0) data = compressed;
        else if (method === 8) data = await this.inflateRaw(compressed);
        else throw new Error(`Unsupported ZIP method: ${method}`);

        out.push({ name, data });
      }

      p = nameEnd + extraLength + commentLength;
    }
    return out;
  }

  private findEocdOffset(bytes: Uint8Array): number {
    const minEocdLength = 22;
    const maxCommentLength = 65535;
    const start = Math.max(0, bytes.length - (minEocdLength + maxCommentLength));
    for (let i = bytes.length - minEocdLength; i >= start; i--) {
      if (
        bytes[i] === 0x50 &&
        bytes[i + 1] === 0x4b &&
        bytes[i + 2] === 0x05 &&
        bytes[i + 3] === 0x06
      ) {
        return i;
      }
    }
    return -1;
  }

  private async inflateRaw(input: Uint8Array): Promise<Uint8Array> {
    const ds = new DecompressionStream("deflate-raw");
    const stream = new Blob([input]).stream().pipeThrough(ds);
    const output = await new Response(stream).arrayBuffer();
    return new Uint8Array(output);
  }

  private isZipFile(file: File): boolean {
    return file.name.toLowerCase().endsWith(".zip") || file.type === "application/zip";
  }

  private isAudioFile(file: File): boolean {
    if (file.type.toLowerCase().startsWith("audio/")) return true;
    return this.audioExtensions.has(this.fileExtension(file.name));
  }

  private isVideoFile(file: File): boolean {
    if (file.type.toLowerCase().startsWith("video/")) return true;
    return this.videoExtensions.has(this.fileExtension(file.name));
  }

  private fileExtension(name: string): string {
    const trimmed = name.trim().toLowerCase();
    const idx = trimmed.lastIndexOf(".");
    if (idx < 0 || idx === trimmed.length - 1) return "";
    return trimmed.slice(idx + 1);
  }

  private guessMime(ext: string, kind: "audio" | "video"): string {
    if (kind === "audio") {
      const audioMimes: Record<string, string> = {
        mp3: "audio/mpeg",
        mpga: "audio/mpeg",
        wav: "audio/wav",
        ogg: "audio/ogg",
        oga: "audio/ogg",
        m4a: "audio/mp4",
        aac: "audio/aac",
        flac: "audio/flac",
        opus: "audio/opus",
        webm: "audio/webm",
        weba: "audio/webm"
      };
      return audioMimes[ext] || "audio/*";
    }
    const videoMimes: Record<string, string> = {
      mp4: "video/mp4",
      webm: "video/webm",
      mkv: "video/x-matroska",
      mov: "video/quicktime",
      avi: "video/x-msvideo",
      m4v: "video/x-m4v",
      ogv: "video/ogg"
    };
    return videoMimes[ext] || "video/*";
  }

  private async syncEntriesToDrive(pairs: Array<{ file: File; entry: MediaEntry }>, kind: "audio" | "video"): Promise<void> {
    for (const pair of pairs) {
      try {
        const created = await this.uploadFileToDrive(pair.file);
        pair.entry.driveFileId = created?.id;
      } catch {
        if (kind === "audio") {
          this.audioError = this.i18n.t("media.error.driveSyncFailed");
        } else {
          this.videoError = this.i18n.t("media.error.driveSyncFailed");
        }
      }
    }
  }

  private async uploadFileToDrive(file: File): Promise<{ id: string } | null> {
    const event = await firstValueFrom(
      this.api.uploadFile(null, file, null).pipe(filter((e) => e.type === HttpEventType.Response))
    );
    return (event as HttpResponse<{ id: string }>).body || null;
  }

  private loadDriveMedia() {
    this.api.listFiles({ page: 1, pageSize: 200 }).subscribe({
      next: (resp) => {
        const items = resp.items || [];
        const driveAudio = items
          .filter((item) => this.isAudioCandidate(this.extractMime(item), item.name))
          .map((item) => this.createEntryFromDrive(item.id, item.name, this.extractMime(item), item.size));
        const driveVideo = items
          .filter((item) => this.isVideoCandidate(this.extractMime(item), item.name))
          .map((item) => this.createEntryFromDrive(item.id, item.name, this.extractMime(item), item.size));
        this.audioPlaylist = [...this.audioPlaylist, ...driveAudio];
        this.videoPlaylist = [...this.videoPlaylist, ...driveVideo];
      },
      error: () => {
        // silent
      }
    });
  }

  private createEntryFromDrive(id: string, name: string, mime?: string, size?: number): MediaEntry {
    return {
      id: this.nextId++,
      title: name,
      url: "",
      sourceType: "drive",
      mime,
      size,
      driveFileId: id
    };
  }

  private async loadDriveEntryUrl(entry: MediaEntry, kind: "audio" | "video"): Promise<void> {
    if (!entry.driveFileId) return;
    try {
      const response = await firstValueFrom(this.api.downloadFile(entry.driveFileId));
      const blob = response.body as Blob;
      const url = URL.createObjectURL(blob);
      this.objectUrls.add(url);
      entry.url = url;
      entry.objectUrl = true;
      if (kind === "audio") {
        this.globalAudio.load(entry.url, entry.title, true);
      } else {
        this.videoUrl = entry.url;
        this.videoSource = entry.title;
        this.videoMeta = this.buildMeta(entry);
      }
    } catch {
      if (kind === "audio") this.audioError = this.i18n.t("media.error.driveLoadFailed");
      else this.videoError = this.i18n.t("media.error.driveLoadFailed");
    }
  }

  private isAudioCandidate(mime: string | undefined, name: string): boolean {
    if ((mime || "").toLowerCase().startsWith("audio/")) return true;
    return this.audioExtensions.has(this.fileExtension(name));
  }

  private isVideoCandidate(mime: string | undefined, name: string): boolean {
    if ((mime || "").toLowerCase().startsWith("video/")) return true;
    return this.videoExtensions.has(this.fileExtension(name));
  }

  private extractMime(item: JsonValue): string | undefined {
    const candidate = item as { mimeType?: string; type?: string };
    return candidate.mimeType || candidate.type;
  }

  private playRelativeAudio(delta: number) {
    if (!this.audioPlaylist.length) return;
    const currentIndex = this.audioPlaylist.findIndex((entry) => entry.id === this.currentAudioId);
    const start = currentIndex >= 0 ? currentIndex : 0;
    const next = this.audioPlaylist[start + delta];
    if (!next) return;
    this.selectAudio(next);
  }

  private playRelativeVideo(delta: number) {
    if (!this.videoPlaylist.length) return;
    const currentIndex = this.videoPlaylist.findIndex((entry) => entry.id === this.currentVideoId);
    const start = currentIndex >= 0 ? currentIndex : 0;
    const next = this.videoPlaylist[start + delta];
    if (!next) return;
    this.selectVideo(next);
    queueMicrotask(() => {
      const player = this.videoPlayer?.nativeElement;
      if (!player) return;
      this.ensureVideoSound(player);
      void player.play();
    });
  }

  private ensureVideoSound(player: HTMLVideoElement) {
    const targetVolume = this.videoVolume > 0 ? this.videoVolume : 0.8;
    this.videoVolume = targetVolume;
    player.volume = targetVolume;
    if (player.muted && targetVolume > 0) {
      player.muted = false;
    }
    this.videoMuted = player.muted || targetVolume === 0;
  }

  private refreshVideoSoundNotice(player: HTMLVideoElement) {
    const maybeVideo = player as HTMLVideoElement & {
      mozHasAudio?: boolean;
      webkitAudioDecodedByteCount?: number;
      audioTracks?: { length: number };
    };

    let hasAudio = true;
    if (typeof maybeVideo.mozHasAudio === "boolean") {
      hasAudio = maybeVideo.mozHasAudio;
    } else if (maybeVideo.audioTracks && typeof maybeVideo.audioTracks.length === "number") {
      hasAudio = maybeVideo.audioTracks.length > 0;
    } else if (typeof maybeVideo.webkitAudioDecodedByteCount === "number" && maybeVideo.readyState >= 2) {
      hasAudio = maybeVideo.webkitAudioDecodedByteCount > 0;
    }

    this.videoSoundNotice = hasAudio ? "" : this.i18n.t("media.video.notice.noAudioTrack");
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
