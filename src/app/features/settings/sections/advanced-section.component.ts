import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";
import { DateFormat } from "../settings.model";

@Component({
  selector: "app-settings-advanced",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Avance</h3>
      <p class="muted">Preferences systeme et reinitialisation.</p>

      <div class="field-grid">
        <label>
          <span>Langue</span>
          <select [(ngModel)]="language" (change)="saveLanguage()">
            <option value="fr">Francais</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          <span>Fuseau horaire</span>
          <select [(ngModel)]="timezone" (change)="saveTimezone()">
            <option value="local">Local</option>
            <option value="UTC">UTC</option>
          </select>
        </label>
        <label>
          <span>Format date</span>
          <select [(ngModel)]="dateFormat" (change)="saveDateFormat()">
            <option value="dd/mm/yyyy">JJ/MM/AAAA</option>
            <option value="mm/dd/yyyy">MM/JJ/AAAA</option>
            <option value="yyyy-mm-dd">AAAA-MM-JJ</option>
          </select>
        </label>
      </div>

      <div class="actions">
        <button class="btn ghost" type="button" (click)="resetUi()">Reinitialiser les preferences UI</button>
        <button class="btn danger" type="button" (click)="openReset()">Reinitialiser l'application</button>
      </div>

      <div class="modal" *ngIf="resetOpen">
        <div class="modal-backdrop" (click)="closeReset()"></div>
        <div class="modal-card" (click)="$event.stopPropagation()">
          <h4>Confirmer la reinitialisation</h4>
          <p class="muted">Cette action remet les preferences a zero.</p>
          <div class="modal-actions">
            <button class="btn ghost" type="button" (click)="closeReset()">Annuler</button>
            <button class="btn danger" type="button" (click)="confirmReset()">Confirmer</button>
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
      select {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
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
export class AdvancedSectionComponent {
  language = this.settings.snapshot.advanced.language;
  timezone = this.settings.snapshot.advanced.timezone;
  dateFormat: DateFormat = this.settings.snapshot.advanced.dateFormat;
  resetOpen = false;

  constructor(private settings: SettingsService) {}

  saveLanguage() {
    this.settings.setLanguage(this.language);
  }

  saveTimezone() {
    this.settings.setTimezone(this.timezone);
  }

  saveDateFormat() {
    this.settings.setDateFormat(this.dateFormat);
  }

  resetUi() {
    this.settings.resetUi();
  }

  openReset() {
    this.resetOpen = true;
  }

  closeReset() {
    this.resetOpen = false;
  }

  confirmReset() {
    this.settings.resetUi();
    this.resetOpen = false;
  }
}
