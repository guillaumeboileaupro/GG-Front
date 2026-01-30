import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AuthService } from "../../../core/auth/auth.service";
import { UserProfileService } from "../services/user-profile.service";

@Component({
  selector: "app-settings-account",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="section">
      <h3>Compte</h3>
      <p class="muted">Informations generales liees a votre compte.</p>

      <div class="field-grid">
        <div class="field">
          <label>Email</label>
          <div class="value">{{ email || "-" }}</div>
        </div>
        <div class="field">
          <label>ID utilisateur</label>
          <div class="value copy-row">
            <span>{{ userId || "-" }}</span>
            <button class="btn ghost" type="button" (click)="copyId()">Copier</button>
          </div>
        </div>
        <div class="field">
          <label>Date de creation</label>
          <div class="value">{{ createdAt || "-" }}</div>
        </div>
      </div>

      <div class="actions">
        <button class="btn ghost" type="button" (click)="logout()">Se deconnecter</button>
        <button class="btn danger" type="button" (click)="openDelete()">Supprimer le compte</button>
      </div>

      <div class="banner" *ngIf="message">{{ message }}</div>

      <div class="modal" *ngIf="deleteOpen">
        <div class="modal-backdrop" (click)="closeDelete()"></div>
        <div class="modal-card" (click)="$event.stopPropagation()">
          <h4>Confirmer la suppression</h4>
          <p class="muted">
            Cette action supprime votre compte. Vous devrez vous reconnecter pour revenir.
          </p>
          <div class="modal-actions">
            <button class="btn ghost" type="button" (click)="closeDelete()">Annuler</button>
            <button class="btn danger" type="button" (click)="confirmDelete()">Confirmer</button>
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
      .field label {
        display: block;
        font-size: 12px;
        color: var(--settings-muted);
        margin-bottom: 6px;
      }
      .value {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        font-size: 14px;
      }
      .copy-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
      .banner {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        font-size: 13px;
      }
      .modal {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 60;
      }
      .modal-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.4);
      }
      .modal-card {
        position: relative;
        background: var(--settings-panel);
        border-radius: 14px;
        border: 1px solid var(--settings-border);
        padding: 18px;
        width: min(440px, 90vw);
        z-index: 1;
      }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 16px;
      }
    `
  ]
})
export class AccountSectionComponent {
  deleteOpen = false;
  message = "";

  constructor(private auth: AuthService, private profile: UserProfileService) {}

  private get userSnapshot(): { id?: string; email?: string; createdAt?: string; user?: { id?: string; email?: string; createdAt?: string } } | null {
    return this.auth.user() as unknown as {
      id?: string;
      email?: string;
      createdAt?: string;
      user?: { id?: string; email?: string; createdAt?: string };
    } | null;
  }

  get email() {
    return this.userSnapshot?.email || this.userSnapshot?.user?.email || "";
  }

  get userId() {
    return this.userSnapshot?.id || this.userSnapshot?.user?.id || "";
  }

  get createdAt() {
    return this.userSnapshot?.createdAt || this.userSnapshot?.user?.createdAt || "";
  }

  logout() {
    this.auth.logout();
    this.message = "Vous etes deconnecte.";
  }

  copyId() {
    if (!this.userId) return;
    navigator.clipboard?.writeText(this.userId);
    this.message = "ID copie.";
    setTimeout(() => (this.message = ""), 2000);
  }

  openDelete() {
    this.deleteOpen = true;
  }

  closeDelete() {
    this.deleteOpen = false;
  }

  confirmDelete() {
    this.profile.requestAccountDeletion().subscribe(() => {
      this.message = "Demande envoyee.";
    });
    this.deleteOpen = false;
  }
}
