import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";

@Component({
  selector: "app-user",
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="page">
      <header class="page-header">
        <h2>Mon compte</h2>
        <p>Resume du profil et acces rapide.</p>
      </header>
      <div class="grid">
        <div class="card">
          <div class="label">Profil</div>
          <div class="value">Nom, email, role</div>
        </div>
        <div class="card">
          <div class="label">Stockage</div>
          <div class="value">Utilisation et limites</div>
        </div>
        <div class="card">
          <div class="label">Activite</div>
          <div class="value">Dernieres connexions</div>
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
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 10px;
        max-width: 640px;
      }
      .card {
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
export class UserComponent {}
