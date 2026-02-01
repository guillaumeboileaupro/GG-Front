import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { UserProfileService } from "../services/user-profile.service";

@Component({
  selector: "app-settings-profile",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Profil</h3>
      <p class="muted">Mettez a jour votre profil public.</p>

      <div class="avatar-row">
        <div class="avatar">
          <img *ngIf="avatarUrl; else avatarPlaceholder" [src]="avatarUrl" alt="Avatar" />
          <ng-template #avatarPlaceholder>
            <span>{{ initials }}</span>
          </ng-template>
        </div>
        <div class="avatar-actions">
          <input type="file" accept="image/*" (change)="onAvatarChange($event)" />
          <span class="muted">Formats image courants acceptes.</span>
        </div>
      </div>

      <div class="field-grid">
        <label>
          <span>Prenom</span>
          <input type="text" [(ngModel)]="firstName" placeholder="Votre prenom" />
        </label>
        <label>
          <span>Nom d'affichage</span>
          <input type="text" [(ngModel)]="displayName" placeholder="Votre nom" />
        </label>
        <label>
          <span>Pseudo</span>
          <input type="text" [(ngModel)]="username" placeholder="@pseudo" />
        </label>
        <label class="full">
          <span>Bio courte</span>
          <textarea rows="3" [(ngModel)]="bio" placeholder="Quelques mots sur vous"></textarea>
        </label>
      </div>

      <div class="actions">
        <button class="btn" type="button" (click)="save()">Enregistrer</button>
        <span class="muted" *ngIf="status">{{ status }}</span>
      </div>
    </div>
  `,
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
  firstName = "";
  displayName = "";
  username = "";
  bio = "";
  avatarUrl = "";
  status = "";

  constructor(private profile: UserProfileService) {
    this.profile.profile$.subscribe((state) => {
      this.firstName = state.firstName;
      this.displayName = state.displayName;
      this.username = state.username;
      this.bio = state.bio;
      this.avatarUrl = state.avatarUrl;
    });
  }

  get initials() {
    const name = this.displayName || this.username || "?";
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
        firstName: this.firstName,
        displayName: this.displayName,
        username: this.username,
        bio: this.bio,
        avatarUrl: this.avatarUrl
      })
      .subscribe(() => {
        this.status = "Modifications enregistrees";
        setTimeout(() => (this.status = ""), 2000);
      });
  }
}
