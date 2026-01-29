import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";

@Component({
  selector: "app-settings-notifications",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Notifications</h3>
      <p class="muted">Gerez les alertes et rappels.</p>

      <div class="toggle-list">
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.email" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Notifications email</div>
            <div class="desc">Recevoir les notifications par email.</div>
          </div>
        </label>
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.system" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Notifications systeme</div>
            <div class="desc">Alertes locales et systeme.</div>
          </div>
        </label>
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.calendar" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Rappels calendrier</div>
            <div class="desc">Rappels pour vos rendez-vous.</div>
          </div>
        </label>
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="state.shares" (change)="save()" />
          <span class="toggle-ui"></span>
          <div>
            <div class="label">Partages</div>
            <div class="desc">Notifications pour Drive, Notes et Photos.</div>
          </div>
        </label>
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
    `
  ]
})
export class NotificationsSectionComponent {
  state = { ...this.settings.snapshot.notifications };

  constructor(private settings: SettingsService) {}

  save() {
    this.settings.update({ notifications: { ...this.state } });
  }
}
