import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-profile",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile-section.component.html',
  styles: [
    `
      .section {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .muted {
        color: var(--settings-muted);
        font-size: 13px;
        margin: 0;
      }
      .avatar-row {
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .avatar {
        width: 72px;
        height: 72px;
        border-radius: 16px;
        background: var(--settings-surface);
        border: 1px solid var(--settings-border);
        display: grid;
        place-items: center;
        overflow: hidden;
        color: var(--settings-text);
        font-weight: 600;
      }
      .avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .avatar-actions {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field-grid {
        display: grid;
        gap: 12px;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      }
      label span {
        display: block;
        font-size: 12px;
        color: var(--settings-muted);
        margin-bottom: 6px;
      }
      input,
      textarea {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
        resize: vertical;
      }
      .full {
        grid-column: 1 / -1;
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .error {
        color: var(--danger);
        font-size: 12px;
      }
      .avatar-actions .btn {
        width: fit-content;
      }
    `
  ]
})
export class ProfileSectionComponent {
  displayName = "";
  firstName = "";
  lastName = "";
  username = "";
  bio = "";
  avatarUrl = "";
  status = "";
  error = "";
  avatarSaving = false;
  private readonly maxAvatarDataUrlLength = 900_000;

  constructor(private profile: UserProfileService, public i18n: I18nService) {
    this.profile.profile$.subscribe((state) => {
      this.displayName = state.displayName;
      this.firstName = state.firstName;
      this.lastName = state.lastName;
      this.username = state.username;
      this.bio = state.bio;
      this.avatarUrl = state.avatarUrl;
    });
  }

  get initials() {
    const name = this.displayName || this.firstName || this.username || "?";
    return name.slice(0, 1).toUpperCase();
  }

  async onAvatarChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    this.error = "";
    this.status = "";

    if (!file.type.startsWith("image/")) {
      this.error = this.i18n.t("settings.profile.avatarInvalid");
      return;
    }

    this.avatarSaving = true;
    try {
      const avatarDataUrl = await this.prepareAvatarDataUrl(file);
      this.avatarUrl = avatarDataUrl;
      this.profile.updateProfile({ avatarUrl: avatarDataUrl }).subscribe({
        next: () => {
          this.status = this.i18n.t("settings.profile.avatarSaved");
          setTimeout(() => (this.status = ""), 2000);
          this.avatarSaving = false;
        },
        error: () => {
          this.error = this.i18n.t("settings.profile.avatarFailed");
          this.avatarSaving = false;
        }
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      this.error =
        code === "avatar_too_large"
          ? this.i18n.t("settings.profile.avatarTooLarge")
          : this.i18n.t("settings.profile.avatarFailed");
      this.avatarSaving = false;
    }
  }

  removeAvatar() {
    this.error = "";
    this.status = "";
    this.avatarSaving = true;
    this.avatarUrl = "";
    this.profile.updateProfile({ avatarUrl: "" }).subscribe({
      next: () => {
        this.status = this.i18n.t("settings.profile.avatarRemoved");
        setTimeout(() => (this.status = ""), 2000);
        this.avatarSaving = false;
      },
      error: () => {
        this.error = this.i18n.t("settings.profile.avatarFailed");
        this.avatarSaving = false;
      }
    });
  }

  save() {
    this.error = "";
    this.profile
      .updateProfile({
        displayName: this.displayName,
        firstName: this.firstName,
        lastName: this.lastName,
        username: this.username,
        bio: this.bio,
        avatarUrl: this.avatarUrl
      })
      .subscribe({
        next: () => {
          this.status = this.i18n.t("settings.profile.saved");
          setTimeout(() => (this.status = ""), 2000);
        },
        error: () => {
          this.error = this.i18n.t("error.generic");
        }
      });
  }

  private async prepareAvatarDataUrl(file: File): Promise<string> {
    const original = await this.readFileAsDataUrl(file);
    const compressed = await this.compressDataUrl(original);
    if (compressed.length <= this.maxAvatarDataUrlLength) {
      return compressed;
    }
    if (original.length <= this.maxAvatarDataUrlLength) {
      return original;
    }
    throw new Error("avatar_too_large");
  }

  private readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read_failed"));
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(file);
    });
  }

  private loadImage(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onerror = () => reject(new Error("image_decode_failed"));
      image.onload = () => resolve(image);
      image.src = dataUrl;
    });
  }

  private async compressDataUrl(dataUrl: string): Promise<string> {
    const image = await this.loadImage(dataUrl);
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(image.width || 1, image.height || 1));
    const width = Math.max(1, Math.round((image.width || 1) * scale));
    const height = Math.max(1, Math.round((image.height || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return dataUrl;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    let best = canvas.toDataURL("image/jpeg", 0.82);
    for (const quality of [0.82, 0.74, 0.66, 0.58, 0.5]) {
      const candidate = canvas.toDataURL("image/jpeg", quality);
      if (candidate.length < best.length) {
        best = candidate;
      }
      if (candidate.length <= this.maxAvatarDataUrlLength) {
        return candidate;
      }
    }
    return best;
  }
}
