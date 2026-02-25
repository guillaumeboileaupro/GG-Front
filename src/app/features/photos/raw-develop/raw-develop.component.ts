import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from "@angular/core";
import { Subscription } from "rxjs";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { PhotoDto } from "personal-cloud-shared";
import { ApiService } from "../../../core/api/api.service";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { I18nService } from "../../../core/utils/i18n.service";
import { RawDevelopSettings } from "./raw-develop.model";
import { RawDevelopService, RawPreset } from "./raw-develop.service";
import { getRawExtensionDescription, isRawExtension, isRawPhoto } from "./raw-develop.util";

type LocalTool = "none" | "brush" | "gradient";
type Point = { x: number; y: number };

@Component({
  selector: "app-raw-develop",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./raw-develop.component.html",
  styleUrls: ["./raw-develop.component.css"]
})
export class RawDevelopComponent implements OnInit, OnDestroy {
  @ViewChild("previewCanvas") previewCanvas?: ElementRef<HTMLCanvasElement>;

  filenameExample = "";
  rawDescription = "";
  rawDetected = false;
  photo: PhotoDto | null = null;
  fileUrl = "";
  previewUrl = "";
  loading = true;
  error = "";
  settings!: RawDevelopSettings;
  rawUnavailable = false;
  notice = "";
  presets: RawPreset[] = [];
  presetName = "";
  selectedPresetId = "";
  applyingPreset = false;
  exporting = false;
  showBefore = false;

  localTool: LocalTool = "none";
  localExposure = 30;
  localSaturation = 0;
  localWarmth = 0;
  brushSize = 56;
  brushFlow = 45;
  showLocalMask = true;

  private renderTimer?: number;
  private localRenderFrame?: number;
  private localeSub?: Subscription;
  private sourceImage: HTMLImageElement | null = null;
  private brushMask = new Float32Array(0);
  private gradientMask = new Float32Array(0);
  private brushDrawing = false;
  private gradientDrawing = false;
  private gradientStart: Point | null = null;
  private gradientEnd: Point | null = null;
  private localMaskPhotoId = "";
  private previewSourceFallbackTried = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    private raw: RawDevelopService,
    private snack: SnackbarService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.notice = this.i18n.t("raw.notice");
    this.localeSub = this.i18n.locale$.subscribe(() => {
      this.notice = this.i18n.t("raw.notice");
      this.refreshRawDescription();
    });
    const photoId = this.route.snapshot.paramMap.get("id");
    if (!photoId) {
      this.error = this.i18n.t("raw.error.notFound");
      this.loading = false;
      return;
    }
    this.settings = this.raw.defaults();
    this.api.getPhoto(photoId).subscribe({
      next: (photo) => {
        this.photo = photo;
        this.rawUnavailable = !isRawPhoto(photo);
        this.loading = false;
        if (!this.rawUnavailable) {
          this.loadFile(photoId);
          this.loadSettings(photoId);
          this.loadPresets();
        }
      },
      error: () => {
        this.error = this.i18n.t("raw.error.loadFailed");
        this.loading = false;
      }
    });
  }

  onFilenameExampleChange(value: string) {
    this.filenameExample = value;
    this.refreshRawDescription();
  }

  private extractExtension(filename: string): string {
    const clean = filename.trim();
    if (!clean) return "";
    const dot = clean.lastIndexOf(".");
    return dot >= 0 ? clean.slice(dot) : clean;
  }

  ngOnDestroy(): void {
    if (this.fileUrl) URL.revokeObjectURL(this.fileUrl);
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    if (this.renderTimer) window.clearTimeout(this.renderTimer);
    if (this.localRenderFrame) window.cancelAnimationFrame(this.localRenderFrame);
    this.localeSub?.unsubscribe();
  }

  private isRenderableImageBlob(blob: Blob | null | undefined): blob is Blob {
    return Boolean(blob && blob.size > 0 && (blob.type || "").toLowerCase().startsWith("image/"));
  }

  private setFileUrl(blob: Blob) {
    if (this.fileUrl) URL.revokeObjectURL(this.fileUrl);
    this.fileUrl = URL.createObjectURL(blob);
    this.previewSourceFallbackTried = false;
  }

  private setPreviewUrl(blob: Blob) {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = URL.createObjectURL(blob);
  }

  private loadFileFromThumbnail(id: string) {
    this.api.getPhotoThumbnail(id).subscribe({
      next: (blob) => {
        if (!this.isRenderableImageBlob(blob)) {
          this.error = this.i18n.t("raw.error.previewUnavailable");
          return;
        }
        this.setFileUrl(blob);
        this.error = "";
      },
      error: () => {
        this.error = this.i18n.t("raw.error.previewUnavailable");
      }
    });
  }

  private loadFile(id: string) {
    this.raw.renderPreview(id).subscribe({
      next: (blob) => {
        if (!this.isRenderableImageBlob(blob)) {
          this.loadFileFromThumbnail(id);
          return;
        }
        this.setFileUrl(blob);
        this.error = "";
      },
      error: () => {
        this.loadFileFromThumbnail(id);
      }
    });
  }

  private loadSettings(id: string) {
    this.raw.loadSettings(id).subscribe({
      next: (settings) => {
        this.settings = settings;
        this.scheduleRender();
      },
      error: () => {
        this.settings = this.raw.defaults();
        this.scheduleRender();
      }
    });
  }

  private loadPresets() {
    this.raw.listPresets().subscribe((presets) => {
      this.presets = presets;
      if (!this.selectedPresetId && presets.length) {
        this.selectedPresetId = presets[0].id;
      }
    });
  }

  apply() {
    if (!this.photo) return;
    this.raw.saveSettings(this.photo.id, this.settings).subscribe({
      next: (saved) => {
        this.settings = saved;
        this.raw.setPreset(saved);
        this.snack.show(this.i18n.t("raw.status.settingsSaved"), "success");
        this.scheduleRender(true);
      },
      error: () => this.snack.show(this.i18n.t("raw.error.saveFailed"), "error")
    });
  }

  reset() {
    if (!this.photo) return;
    this.settings = this.raw.resetSettings(this.photo.id);
    this.resetLocalAdjustments();
    this.clearLocalMask();
    this.scheduleRender(true);
  }

  cancel() {
    this.router.navigateByUrl("/photos");
  }

  toggleBeforeAfter() {
    this.showBefore = !this.showBefore;
  }

  onSettingChange() {
    this.scheduleRender();
  }

  exportJpeg() {
    if (!this.photo) return;
    this.exporting = true;
    this.raw.exportJpeg(this.photo.id, this.settings).subscribe({
      next: (blob) => {
        this.exporting = false;
        if (!blob || blob.size === 0) {
          this.snack.show(this.i18n.t("raw.error.exportUnavailable"), "error");
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = blob.type === "image/png" ? "png" : "jpg";
        a.download = `raw-${this.photo?.id}.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.exporting = false;
        this.snack.show(this.i18n.t("raw.error.exportFailed"), "error");
      }
    });
  }

  applyPreset() {
    if (!this.photo || !this.selectedPresetId) return;
    this.applyingPreset = true;
    this.raw.applyPreset(this.photo.id, this.selectedPresetId).subscribe({
      next: (settings) => {
        this.settings = settings;
        this.applyingPreset = false;
        this.snack.show(this.i18n.t("raw.status.presetApplied"), "success");
        this.scheduleRender(true);
      },
      error: () => {
        this.applyingPreset = false;
        this.snack.show(this.i18n.t("raw.error.presetUnavailable"), "error");
      }
    });
  }

  savePreset() {
    if (!this.photo) return;
    this.raw.createPreset(this.presetName, this.settings).subscribe((preset) => {
      if (!preset) {
        this.snack.show(this.i18n.t("raw.error.presetNameRequired"), "error");
        return;
      }
      this.presets = [preset, ...this.presets];
      this.selectedPresetId = preset.id;
      this.presetName = "";
      this.snack.show(this.i18n.t("raw.status.presetSaved"), "success");
    });
  }

  deletePreset() {
    if (!this.selectedPresetId) return;
    const id = this.selectedPresetId;
    this.raw.deletePreset(id).subscribe(() => {
      this.presets = this.presets.filter((p) => p.id !== id);
      this.selectedPresetId = this.presets[0]?.id || "";
      this.snack.show(this.i18n.t("raw.status.presetDeleted"), "success");
    });
  }

  private refreshRawDescription() {
    const ext = this.extractExtension(this.filenameExample || "");
    this.rawDetected = isRawExtension(ext);
    this.rawDescription = this.rawDetected ? this.i18n.t(getRawExtensionDescription(ext)) : "";
  }

  sliderLabel(value: number) {
    return value > 0 ? `+${value}` : String(value);
  }

  setLocalTool(tool: LocalTool) {
    this.localTool = this.localTool === tool ? "none" : tool;
  }

  onLocalControlChange() {
    this.requestLocalRender();
  }

  clearLocalMask() {
    if (this.brushMask.length) this.brushMask.fill(0);
    if (this.gradientMask.length) this.gradientMask.fill(0);
    this.gradientStart = null;
    this.gradientEnd = null;
    this.requestLocalRender();
  }

  onPreviewSourceLoad(event: Event) {
    const image = event.target as HTMLImageElement | null;
    if (!image || !Number.isFinite(image.naturalWidth) || !Number.isFinite(image.naturalHeight)) return;
    if (image.naturalWidth <= 0 || image.naturalHeight <= 0) return;
    this.sourceImage = image;
    this.syncCanvasAndMask(image);
    this.renderPreviewCanvas();
  }

  onPreviewSourceError() {
    if (!this.photo || this.previewSourceFallbackTried) return;
    this.previewSourceFallbackTried = true;
    this.api.getPhotoThumbnail(this.photo.id).subscribe({
      next: (blob) => {
        if (!this.isRenderableImageBlob(blob)) {
          this.error = this.i18n.t("raw.error.previewUnavailable");
          return;
        }
        this.setFileUrl(blob);
        this.error = "";
      },
      error: () => {
        this.error = this.i18n.t("raw.error.previewUnavailable");
      }
    });
  }

  onPreviewPointerDown(event: PointerEvent) {
    const point = this.getCanvasPoint(event);
    const canvas = this.previewCanvas?.nativeElement;
    if (!point || !canvas) return;
    if (this.localTool === "brush") {
      this.brushDrawing = true;
      canvas.setPointerCapture(event.pointerId);
      this.paintBrush(point.x, point.y);
      this.requestLocalRender();
      return;
    }
    if (this.localTool === "gradient") {
      this.gradientDrawing = true;
      this.gradientStart = point;
      this.gradientEnd = point;
      canvas.setPointerCapture(event.pointerId);
      this.rebuildGradientMask();
      this.requestLocalRender();
    }
  }

  onPreviewPointerMove(event: PointerEvent) {
    const point = this.getCanvasPoint(event);
    if (!point) return;
    if (this.localTool === "brush" && this.brushDrawing) {
      this.paintBrush(point.x, point.y);
      this.requestLocalRender();
      return;
    }
    if (this.localTool === "gradient" && this.gradientDrawing) {
      this.gradientEnd = point;
      this.rebuildGradientMask();
      this.requestLocalRender();
    }
  }

  onPreviewPointerUp(event: PointerEvent) {
    this.brushDrawing = false;
    this.gradientDrawing = false;
    const canvas = this.previewCanvas?.nativeElement;
    if (!canvas) return;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  onPreviewPointerLeave() {
    if (this.localTool !== "brush") return;
    this.brushDrawing = false;
  }

  private scheduleRender(immediate = false) {
    if (!this.photo) return;
    if (this.renderTimer) window.clearTimeout(this.renderTimer);
    const delay = immediate ? 0 : 250;
    this.renderTimer = window.setTimeout(() => {
      this.raw.renderPreview(this.photo!.id, this.settings).subscribe({
        next: (blob) => {
          if (!this.isRenderableImageBlob(blob)) {
            this.error = this.i18n.t("raw.error.previewUnavailable");
            return;
          }
          this.setPreviewUrl(blob);
          this.error = "";
        },
        error: () => {
          // Keep the last valid preview/file visible but surface the failure.
          this.error = this.i18n.t("raw.error.previewUnavailable");
        }
      });
    }, delay);
  }

  private resetLocalAdjustments() {
    this.localTool = "none";
    this.localExposure = 30;
    this.localSaturation = 0;
    this.localWarmth = 0;
    this.brushSize = 56;
    this.brushFlow = 45;
    this.showLocalMask = true;
  }

  private syncCanvasAndMask(image: HTMLImageElement) {
    const canvas = this.previewCanvas?.nativeElement;
    if (!canvas) return;
    const maxEdge = 1700;
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const sizeChanged = canvas.width !== width || canvas.height !== height;
    if (sizeChanged) {
      canvas.width = width;
      canvas.height = height;
    }
    const photoId = this.photo?.id || "";
    const mustResetMask = sizeChanged || this.localMaskPhotoId !== photoId;
    if (mustResetMask) {
      this.brushMask = new Float32Array(width * height);
      this.gradientMask = new Float32Array(width * height);
      this.gradientStart = null;
      this.gradientEnd = null;
      this.localMaskPhotoId = photoId;
    }
  }

  private requestLocalRender() {
    if (this.localRenderFrame) return;
    this.localRenderFrame = window.requestAnimationFrame(() => {
      this.localRenderFrame = undefined;
      this.renderPreviewCanvas();
    });
  }

  private renderPreviewCanvas() {
    const canvas = this.previewCanvas?.nativeElement;
    const image = this.sourceImage;
    if (!canvas || !image) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (canvas.width <= 0 || canvas.height <= 0) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (this.brushMask.length !== canvas.width * canvas.height || this.gradientMask.length !== canvas.width * canvas.height) return;

    const hasLocalAdjustments = Math.abs(this.localExposure) > 0.01 || Math.abs(this.localSaturation) > 0.01 || Math.abs(this.localWarmth) > 0.01;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const pixelCount = canvas.width * canvas.height;
    const exposureFactor = this.localExposure / 100;
    const saturationFactor = this.localSaturation / 100;
    const warmthFactor = this.localWarmth / 100;
    const overlayStrength = this.showLocalMask ? 0.26 : 0;

    for (let i = 0; i < pixelCount; i += 1) {
      const mask = Math.max(this.brushMask[i] || 0, this.gradientMask[i] || 0);
      if (mask <= 0.001) continue;
      const idx = i * 4;
      let r = pixels[idx];
      let g = pixels[idx + 1];
      let b = pixels[idx + 2];

      if (hasLocalAdjustments) {
        if (exposureFactor !== 0) {
          const gain = 1 + exposureFactor * mask;
          r *= gain;
          g *= gain;
          b *= gain;
        }
        if (saturationFactor !== 0) {
          const grey = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = 1 + saturationFactor * mask;
          r = grey + (r - grey) * sat;
          g = grey + (g - grey) * sat;
          b = grey + (b - grey) * sat;
        }
        if (warmthFactor !== 0) {
          const warm = 44 * warmthFactor * mask;
          r += warm;
          g += warm * 0.12;
          b -= warm;
        }
      }

      if (overlayStrength > 0) {
        const alpha = overlayStrength * mask;
        r = r * (1 - alpha) + 52 * alpha;
        g = g * (1 - alpha) + 136 * alpha;
        b = b * (1 - alpha) + 255 * alpha;
      }

      pixels[idx] = this.toByte(r);
      pixels[idx + 1] = this.toByte(g);
      pixels[idx + 2] = this.toByte(b);
    }

    ctx.putImageData(imageData, 0, 0);
    this.drawGradientGuide(ctx);
  }

  private drawGradientGuide(ctx: CanvasRenderingContext2D) {
    if (!this.gradientStart || !this.gradientEnd) return;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(104, 202, 255, 0.9)";
    ctx.beginPath();
    ctx.moveTo(this.gradientStart.x, this.gradientStart.y);
    ctx.lineTo(this.gradientEnd.x, this.gradientEnd.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(104, 202, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(this.gradientStart.x, this.gradientStart.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.gradientEnd.x, this.gradientEnd.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private paintBrush(x: number, y: number) {
    const canvas = this.previewCanvas?.nativeElement;
    if (!canvas) return;
    if (this.brushMask.length !== canvas.width * canvas.height) return;
    const radius = Math.max(4, Math.round(this.brushSize));
    const flow = this.clamp(this.brushFlow / 100, 0.02, 1);
    const width = canvas.width;
    const height = canvas.height;
    const minX = Math.max(0, Math.floor(x - radius));
    const maxX = Math.min(width - 1, Math.ceil(x + radius));
    const minY = Math.max(0, Math.floor(y - radius));
    const maxY = Math.min(height - 1, Math.ceil(y + radius));

    for (let py = minY; py <= maxY; py += 1) {
      const dy = py - y;
      for (let px = minX; px <= maxX; px += 1) {
        const dx = px - x;
        const distance = Math.sqrt((dx * dx) + (dy * dy));
        if (distance > radius) continue;
        const feather = 1 - (distance / radius);
        const add = flow * feather * feather;
        const index = (py * width) + px;
        this.brushMask[index] = this.clamp(this.brushMask[index] + (add * (1 - this.brushMask[index])), 0, 1);
      }
    }
  }

  private rebuildGradientMask() {
    const canvas = this.previewCanvas?.nativeElement;
    if (!canvas) return;
    if (this.gradientMask.length !== canvas.width * canvas.height) return;
    this.gradientMask.fill(0);
    if (!this.gradientStart || !this.gradientEnd) return;

    const vx = this.gradientEnd.x - this.gradientStart.x;
    const vy = this.gradientEnd.y - this.gradientStart.y;
    const length2 = (vx * vx) + (vy * vy);
    if (length2 < 4) return;

    const width = canvas.width;
    const height = canvas.height;
    for (let py = 0; py < height; py += 1) {
      for (let px = 0; px < width; px += 1) {
        const projection = (((px - this.gradientStart.x) * vx) + ((py - this.gradientStart.y) * vy)) / length2;
        const value = this.clamp(1 - projection, 0, 1);
        this.gradientMask[(py * width) + px] = value;
      }
    }
  }

  private getCanvasPoint(event: PointerEvent): Point | null {
    const canvas = this.previewCanvas?.nativeElement;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
      x: this.clamp(x, 0, canvas.width - 1),
      y: this.clamp(y, 0, canvas.height - 1)
    };
  }

  private toByte(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value)));
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }
}
