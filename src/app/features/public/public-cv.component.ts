import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { CvDto } from "personal-cloud-shared";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-public-cv",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./public-cv.component.html",
  styleUrls: ["./public-cv.component.css"]
})
export class PublicCvComponent implements OnInit {
  cv?: CvDto;
  error: string | null = null;

  constructor(private route: ActivatedRoute, private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id") || "";
    this.api.getPublicCv(id).subscribe({
      next: (cv) => (this.cv = cv),
      error: (err) => (this.error = err.message || this.i18n.t("cv.public.notFound"))
    });
  }
}
