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

  onAvatarChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.avatarUrl = String(reader.result || "");
      this.profile.updateProfile({ avatarUrl: this.avatarUrl }).subscribe();
    };
    reader.readAsDataURL(file);
  }

  save() {
    this.profile
      .updateProfile({
        displayName: this.displayName,
        firstName: this.firstName,
        lastName: this.lastName,
        username: this.username,
        bio: this.bio,
        avatarUrl: this.avatarUrl
      })
      .subscribe(() => {
        this.status = this.i18n.t("settings.profile.saved");
        setTimeout(() => (this.status = ""), 2000);
      });
  }
}
