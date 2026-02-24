import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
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

@Component({
  selector: "app-raw-develop",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./raw-develop.component.html",
  styleUrls: ["./raw-develop.component.css"]
})
export class RawDevelopComponent implements OnInit, OnDestroy {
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
  private renderTimer?: number;
  private localeSub?: Subscription;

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
    this.localeSub?.unsubscribe();
  }

  private loadFile(id: string) {
    this.api.getPhotoFile(id).subscribe({
      next: (blob) => {
        if (this.fileUrl) URL.revokeObjectURL(this.fileUrl);
        this.fileUrl = URL.createObjectURL(blob);
      },
      error: () => {
        this.error = this.i18n.t("raw.error.previewUnavailable");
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
    this.raw.exportJpeg(this.photo.id, this.settings, 90).subscribe({
      next: (blob) => {
        this.exporting = false;
        if (!blob || blob.size === 0) {
          this.snack.show(this.i18n.t("raw.error.exportUnavailable"), "error");
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `raw-${this.photo?.id}.jpg`;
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

  private scheduleRender(immediate = false) {
    if (!this.photo) return;
    if (this.renderTimer) window.clearTimeout(this.renderTimer);
    const delay = immediate ? 0 : 250;
    this.renderTimer = window.setTimeout(() => {
      this.raw.renderPreview(this.photo!.id, this.settings).subscribe({
        next: (blob) => {
          if (blob && blob.size > 0) {
            if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
            this.previewUrl = URL.createObjectURL(blob);
            this.error = "";
          }
        },
        error: () => {
          // Keep the last valid preview/file visible but surface the failure.
          this.error = this.i18n.t("raw.error.previewUnavailable");
        }
      });
    }, delay);
  }
}
