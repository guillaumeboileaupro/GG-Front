import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { environment } from "../../../environments/environment";
import { AppConfigService } from "../../core/config/app-config.service";

type ImportResult = {
  ok: true;
  facts: number;
  chatMessages: number;
  activeChatMessages: number;
  offers: number;
  questions: number;
  matches: number;
};

@Component({
  selector: "app-admin-cv-agent-memory-import-page",
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="memory-import-page">
      <header>
        <div>
          <h2>Importer la mémoire de l’ancien agent CV</h2>
          <p>Le fichier reste privé et est envoyé uniquement à l’API authentifiée de GG-Project.</p>
        </div>
        <a class="btn" routerLink="/admin/cv-agent">Retour à l’agent</a>
      </header>

      <article>
        <h3>1. Exporter la base SQLite</h3>
        <p>Depuis le dépôt API contenant le script et en indiquant la base de l’ancien dépôt CV :</p>
        <pre>python3 scripts/export_cv_agent_profile_db.py /chemin/vers/CV/data/profile.db -o cv-agent-profile-db-export.json</pre>
      </article>

      <article>
        <h3>2. Importer le JSON</h3>
        <label>
          Fichier exporté
          <input type="file" accept="application/json,.json" [disabled]="busy" (change)="selectFile($event)" />
        </label>
        <p *ngIf="fileName"><strong>Sélection :</strong> {{ fileName }}</p>
        <button class="btn primary" type="button" [disabled]="busy || !selectedFile" (click)="importMemory()">
          {{ busy ? "Import en cours…" : "Importer dans ma mémoire MongoDB privée" }}
        </button>
      </article>

      <p class="status error" *ngIf="error">{{ error }}</p>
      <article class="status ok" *ngIf="result">
        <h3>Import terminé</h3>
        <ul>
          <li>{{ result.facts }} faits</li>
          <li>{{ result.chatMessages }} messages archivés, dont {{ result.activeChatMessages }} actifs dans le chat</li>
          <li>{{ result.offers }} offres</li>
          <li>{{ result.questions }} questions</li>
          <li>{{ result.matches }} résultats de matching</li>
        </ul>
      </article>
    </section>
  `,
  styles: [`
    .memory-import-page{display:grid;gap:14px;max-width:980px}.memory-import-page>header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.memory-import-page h2,.memory-import-page h3{margin:0}.memory-import-page p{line-height:1.5}.memory-import-page article{border:1px solid var(--border);border-radius:14px;background:var(--surface);padding:14px;display:grid;gap:12px}.memory-import-page label{display:grid;gap:7px}.memory-import-page input{border:1px solid var(--border);border-radius:10px;background:var(--surface-2);color:var(--text);padding:10px}.memory-import-page pre{overflow:auto;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:12px}.btn{border:1px solid var(--border);border-radius:10px;background:var(--surface-2);color:var(--text);padding:9px 12px;text-decoration:none;cursor:pointer;width:fit-content}.btn.primary{border-color:color-mix(in srgb,var(--accent),var(--border) 35%);background:color-mix(in srgb,var(--accent),transparent 85%)}.btn:disabled{opacity:.65;cursor:not-allowed}.status{border:1px solid var(--border);border-radius:10px;padding:10px}.status.ok{border-color:color-mix(in srgb,var(--ok),var(--border) 40%);background:color-mix(in srgb,var(--ok),transparent 90%)}.status.error{border-color:color-mix(in srgb,var(--danger),var(--border) 40%);color:var(--danger)}@media(max-width:680px){.memory-import-page>header{flex-direction:column}.btn{width:100%;box-sizing:border-box}}
  `]
})
export class AdminCvAgentMemoryImportPageComponent {
  busy = false;
  error = "";
  fileName = "";
  selectedFile: File | null = null;
  result: ImportResult | null = null;

  constructor(private readonly http: HttpClient, private readonly config: AppConfigService) {}

  async selectFile(event: Event): Promise<void> {
    this.error = "";
    this.result = null;
    this.selectedFile = null;
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.fileName = file.name;
    try {
      JSON.parse(await file.text());
      this.selectedFile = file;
    } catch {
      this.error = "Le fichier sélectionné n’est pas un JSON valide.";
    }
  }

  importMemory(): void {
    if (!this.selectedFile || this.busy) return;
    this.busy = true;
    this.error = "";
    const formData = new FormData();
    formData.append("file", this.selectedFile, this.selectedFile.name);
    this.http.post<ImportResult>(this.url("/cv-agent/memory/import"), formData).subscribe({
      next: (result) => {
        this.result = result;
        this.busy = false;
      },
      error: (error: { error?: { message?: string }; message?: string }) => {
        this.error = error.error?.message || error.message || "L’import a échoué.";
        this.busy = false;
      }
    });
  }

  private url(path: string): string {
    const base = (this.config.apiUrl || environment.apiUrl || "").trim();
    if (!base || ["localhost", "127.0.0.1"].includes(window.location.hostname) || window.location.hostname.endsWith(".localhost")) return path;
    return `${base}${path}`;
  }
}
