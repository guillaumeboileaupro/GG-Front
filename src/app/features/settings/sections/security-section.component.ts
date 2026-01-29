import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { UserProfileService } from "../services/user-profile.service";

@Component({
  selector: "app-settings-security",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Securite</h3>
      <p class="muted">Gerrez votre mot de passe et vos sessions.</p>

      <div class="field-grid">
        <label>
          <span>Mot de passe actuel</span>
          <input type="password" [(ngModel)]="currentPassword" placeholder="Mot de passe actuel" />
        </label>
        <label>
          <span>Nouveau mot de passe</span>
          <input type="password" [(ngModel)]="newPassword" placeholder="Nouveau mot de passe" />
        </label>
        <label>
          <span>Confirmation</span>
          <input type="password" [(ngModel)]="confirmPassword" placeholder="Confirmer" />
        </label>
      </div>

      <div class="hint">
        Utilisez au moins 8 caracteres, une majuscule, un chiffre.
      </div>

      <div class="actions">
        <button class="btn" type="button" (click)="updatePassword()">Mettre a jour le mot de passe</button>
        <span class="muted" *ngIf="status">{{ status }}</span>
      </div>

      <div class="sessions">
        <div class="sessions-header">
          <h4>Dernieres connexions</h4>
          <button class="btn ghost" type="button" (click)="logoutAll()">Deconnecter toutes les sessions</button>
        </div>
        <div class="empty" *ngIf="sessions.length === 0">Aucune session recente.</div>
        <div class="session-item" *ngFor="let session of sessions">
          <div>
            <div class="session-device">{{ session.device }}</div>
            <div class="session-date">{{ session.lastSeen }}</div>
          </div>
        </div>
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
      input {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
      }
      .hint {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .sessions {
        border-top: 1px solid var(--settings-border);
        padding-top: 12px;
      }
      .sessions-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }
      .session-item {
        border: 1px solid var(--settings-border);
        border-radius: 10px;
        padding: 10px 12px;
        background: var(--settings-surface);
        margin-bottom: 8px;
      }
      .session-device {
        font-weight: 600;
      }
      .session-date {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .empty {
        font-size: 13px;
        color: var(--settings-muted);
      }
    `
  ]
})
export class SecuritySectionComponent {
  currentPassword = "";
  newPassword = "";
  confirmPassword = "";
  status = "";
  sessions: { id: string; device: string; lastSeen: string }[] = [];

  constructor(private profile: UserProfileService) {
    this.profile.listSessions().subscribe((sessions) => (this.sessions = sessions));
  }

  updatePassword() {
    if (!this.currentPassword || !this.newPassword) {
      this.status = "Renseignez les champs.";
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.status = "Les mots de passe ne correspondent pas.";
      return;
    }
    this.profile.changePassword({ currentPassword: this.currentPassword, newPassword: this.newPassword }).subscribe(() => {
      this.status = "Demande envoyee.";
      this.currentPassword = "";
      this.newPassword = "";
      this.confirmPassword = "";
      setTimeout(() => (this.status = ""), 2000);
    });
  }

  logoutAll() {
    this.profile.logoutAllSessions().subscribe(() => {
      this.status = "Sessions mises a jour.";
      setTimeout(() => (this.status = ""), 2000);
    });
  }
}
