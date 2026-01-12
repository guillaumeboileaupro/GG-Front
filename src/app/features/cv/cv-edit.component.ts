import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { CvDto } from "personal-cloud-shared";

@Component({
  selector: "app-cv-edit",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: "./cv-edit.component.html",
  styleUrls: ["./cv-edit.component.css"]
})
export class CvEditComponent implements OnInit {
  cvId = "";
  error: string | null = null;

  form = this.fb.nonNullable.group({
    title: ["", Validators.required],
    content: ["", Validators.required],
    isPublic: [false]
  });

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private api: ApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cvId = this.route.snapshot.paramMap.get("id") || "";
    if (this.cvId) {
      this.api.getCv(this.cvId).subscribe({
        next: (cv) => this.form.patchValue(cv as CvDto),
        error: (err) => (this.error = err.message || "Impossible de charger le CV")
      });
    }
  }

  save() {
    if (this.form.invalid) return;
    this.api.updateCv(this.cvId, this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl("/cv"),
      error: (err) => (this.error = err.message || "Enregistrement impossible")
    });
  }
}
