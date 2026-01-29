import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";
import { UserProfileService } from "../services/user-profile.service";

@Component({
  selector: "app-settings-privacy",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Confidentialite</h3>
      <p class="muted">Controlez la visibilite de votre compte.</p>

      <div class="toggle-list">
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.isPrivate" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Compte prive</div>
            <div class="desc">Seules les personnes invitees peuvent voir vos contenus.</div>
          </div>
        </label>
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.allowLinkShare" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Autoriser le partage par lien</div>
            <div class="desc">Permettre de partager via un lien public.</div>
          </div>
        </label>
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.allowIndexing" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Autoriser l'indexation</div>
            <div class="desc">Autoriser les pages publiques a etre indexees.</div>
          </div>
        </label>
      </div>

      <div class="actions">
        <button class="btn ghost" type="button" (click)="downloadData()">Telecharger mes donnees</button>
        <button class="btn ghost" type="button" (click)="manageSessions()">Gerer les sessions</button>
      </div>
      <div class="muted" *ngIf="status">{{ status }}</div>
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
      .toggle-list {
        display: grid;
        gap: 14px;
      }
      .toggle {
        display: grid;
        grid-template-columns: 42px 1fr;
        gap: 12px;
        align-items: center;
        border: 1px solid var(--settings-border);
        border-radius: 12px;
        padding: 12px;
        background: var(--settings-surface);
        cursor: pointer;
      }
      .toggle input {
        display: none;
      }
      .toggle-ui {
        width: 42px;
        height: 24px;
        border-radius: 999px;
        border: 1px solid var(--settings-border);
        background: var(--settings-panel);
        position: relative;
      }
      .toggle-ui::after {
        content: "";
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--settings-muted);
        position: absolute;
        top: 2px;
        left: 2px;
        transition: transform 0.2s ease, background 0.2s ease;
      }
      .toggle input:checked + .toggle-ui {
        border-color: var(--settings-accent);
      }
      .toggle input:checked + .toggle-ui::after {
        transform: translateX(18px);
        background: var(--settings-accent);
      }
      .label {
        font-weight: 600;
      }
      .desc {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
    `
  ]
})
export class PrivacySectionComponent {
  state = { ...this.settings.snapshot.privacy };
  status = "";

  constructor(private settings: SettingsService, private profile: UserProfileService) {}

  save() {
    this.settings.update({ privacy: { ...this.state } });
  }

  downloadData() {
    const payload = this.profile.exportProfile();
    const url = URL.createObjectURL(payload);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mes-donnees.json";
    link.click();
    URL.revokeObjectURL(url);
    this.status = "Export telecharge.";
    setTimeout(() => (this.status = ""), 2000);
  }

  manageSessions() {
    this.status = "Ouverture des sessions a venir.";
    setTimeout(() => (this.status = ""), 2000);
  }
}
