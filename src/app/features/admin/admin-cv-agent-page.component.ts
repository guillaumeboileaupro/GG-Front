import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import {
  CvAgentService,
  CvApplicationDto,
  CvApplicationStatus
} from "./cv-agent.service";

type CvApplicationForm = {
  company: string;
  role: string;
  offerUrl: string;
  offerText: string;
  language: string;
};

@Component({
  selector: "app-admin-cv-agent-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./admin-cv-agent-page.component.html",
  styleUrls: ["./admin-cv-agent-page.component.css"]
})
export class AdminCvAgentPageComponent implements OnInit {
  readonly statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];

  applications: CvApplicationDto[] = [];
  selectedId = "";
  loading = false;
  generating = false;
  saving = false;
  error = "";
  status = "";
  form: CvApplicationForm = this.emptyForm();

  constructor(private readonly cvAgent: CvAgentService) {}

  ngOnInit(): void {
    this.load();
  }

  get selected(): CvApplicationDto | undefined {
    return this.applications.find((application) => application.id === this.selectedId);
  }

  load(): void {
    this.loading = true;
    this.error = "";
    this.cvAgent.list().subscribe({
      next: (applications) => {
        this.applications = applications;
        if (!this.selectedId && applications.length) this.selectedId = applications[0].id;
        this.loading = false;
      },
      error: (error: Error) => {
        this.error = error.message || "Impossible de charger les candidatures.";
        this.loading = false;
      }
    });
  }

  generate(): void {
    if (!this.formValid() || this.generating) return;
    this.generating = true;
    this.error = "";
    this.status = "";

    this.cvAgent
      .generate({
        company: this.form.company.trim(),
        role: this.form.role.trim(),
        offerUrl: this.form.offerUrl.trim() || undefined,
        offerText: this.form.offerText.trim(),
        language: this.form.language
      })
      .subscribe({
        next: (application) => {
          this.applications = [application, ...this.applications.filter((item) => item.id !== application.id)];
          this.selectedId = application.id;
          this.form = this.emptyForm();
          this.generating = false;
          this.status = "La candidature ciblée a été générée et enregistrée dans l’espace privé.";
        },
        error: (error: Error) => {
          this.error = error.message || "La génération a échoué.";
          this.generating = false;
        }
      });
  }

  select(application: CvApplicationDto): void {
    this.selectedId = application.id;
    this.error = "";
    this.status = "";
  }

  updateSelected(): void {
    const application = this.selected;
    if (!application || this.saving) return;
    this.saving = true;
    this.error = "";

    this.cvAgent.update(application.id, { status: application.status, notes: application.notes }).subscribe({
      next: (updated) => {
        this.applications = this.applications.map((item) => (item.id === updated.id ? updated : item));
        this.saving = false;
        this.status = "Candidature mise à jour.";
      },
      error: (error: Error) => {
        this.error = error.message || "La mise à jour a échoué.";
        this.saving = false;
      }
    });
  }

  remove(application: CvApplicationDto): void {
    if (!window.confirm(`Supprimer la candidature ${application.role} — ${application.company} ?`)) return;
    this.cvAgent.remove(application.id).subscribe({
      next: () => {
        this.applications = this.applications.filter((item) => item.id !== application.id);
        this.selectedId = this.applications[0]?.id || "";
        this.status = "Candidature supprimée.";
      },
      error: (error: Error) => (this.error = error.message || "La suppression a échoué.")
    });
  }

  exportSelected(): void {
    const application = this.selected;
    if (!application) return;
    const content = JSON.stringify(application, null, 2);
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${this.slug(application.company)}-${this.slug(application.role)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  trackByApplicationId(_index: number, application: CvApplicationDto): string {
    return application.id;
  }

  private formValid(): boolean {
    return Boolean(
      this.form.company.trim() &&
        this.form.role.trim() &&
        this.form.offerText.trim().length >= 50
    );
  }

  private emptyForm(): CvApplicationForm {
    return {
      company: "",
      role: "",
      offerUrl: "",
      offerText: "",
      language: "fr"
    };
  }

  private slug(value: string): string {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }
}
