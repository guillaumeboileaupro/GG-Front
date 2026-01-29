import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="page">
      <header class="page-header">
        <h2>Parametres</h2>
        <p>Configuration du compte et des preferences.</p>
      </header>
      <div class="list">
        <div class="item">
          <div class="label">Profil</div>
          <div class="value">Nom, email, mot de passe</div>
        </div>
        <div class="item">
          <div class="label">Securite</div>
          <div class="value">Sessions, appareils, 2FA</div>
        </div>
        <div class="item">
          <div class="label">Notifications</div>
          <div class="value">Emails et alertes</div>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .page {
        padding: 12px 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .page-header h2 {
        margin: 0 0 4px;
      }
      .page-header p {
        margin: 0;
        color: var(--muted);
        font-size: 13px;
      }
      .list {
        display: grid;
        gap: 10px;
        max-width: 520px;
      }
      .item {
        border: 1px solid var(--border);
        background: var(--surface);
        border-radius: 10px;
        padding: 10px 12px;
      }
      .label {
        font-weight: 600;
        margin-bottom: 4px;
      }
      .value {
        color: var(--muted);
        font-size: 12px;
      }
    `
  ]
})
export class SettingsComponent {}
