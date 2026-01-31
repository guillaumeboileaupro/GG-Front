import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";
import { ThemeMode } from "../settings.model";

@Component({
  selector: "app-settings-appearance",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section">
      <h3>Apparence</h3>
      <p class="muted">Choisissez votre theme et vos preferences d'interface.</p>

      <div class="theme-segment" role="group" aria-label="Theme">
        <label class="segment" [class.active]="theme === 'light'">
          <input type="radio" name="theme" value="light" [(ngModel)]="theme" (change)="applyTheme()" />
          <span>Clair</span>
        </label>
        <label class="segment" [class.active]="theme === 'dark'">
          <input type="radio" name="theme" value="dark" [(ngModel)]="theme" (change)="applyTheme()" />
          <span>Sombre</span>
        </label>
        <label class="segment" [class.active]="theme === 'system'">
          <input type="radio" name="theme" value="system" [(ngModel)]="theme" (change)="applyTheme()" />
          <span>Systeme</span>
        </label>
      </div>

      <div class="toggle-row">
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="reducedMotion" (change)="applyMotion()" />
          <span class="toggle-ui"></span>
          <span>Animations reduites</span>
        </label>
      </div>

      <div class="toggle-row">
        <label class="toggle">
          <input type="checkbox" [(ngModel)]="denseMode" (change)="applyDensity()" />
          <span class="toggle-ui"></span>
          <span>Interface dense</span>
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
      .theme-segment {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        border: 1px solid var(--settings-border);
        border-radius: 999px;
        background: var(--settings-surface);
        padding: 4px;
        gap: 4px;
      }
      .segment {
        border-radius: 999px;
        padding: 10px 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
        color: var(--settings-muted);
        border: 1px solid transparent;
      }
      .segment.active {
        background: var(--settings-panel);
        border-color: var(--settings-accent);
        color: var(--settings-text);
        box-shadow: var(--shadow-sm);
      }
      .segment input {
        display: none;
      }
      .toggle-row {
        display: flex;
      }
      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 10px;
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
        background: var(--settings-surface);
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
    `
  ]
})
export class AppearanceSectionComponent {
  theme: ThemeMode = "system";
  reducedMotion = false;
  denseMode = false;

  constructor(private settings: SettingsService) {
    this.theme = this.settings.snapshot.theme;
    this.reducedMotion = this.settings.snapshot.reducedMotion;
    this.denseMode = this.settings.snapshot.denseMode;
  }

  applyTheme() {
    this.settings.setTheme(this.theme);
  }

  applyMotion() {
    this.settings.setReducedMotion(this.reducedMotion);
  }

  applyDensity() {
    this.settings.setDenseMode(this.denseMode);
  }
}
