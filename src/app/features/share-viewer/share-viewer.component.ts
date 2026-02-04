import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { ResolveShareResponseDto } from "personal-cloud-shared";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-share-viewer",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./share-viewer.component.html",
  styleUrls: ["./share-viewer.component.css"]
})
export class ShareViewerComponent implements OnInit {
  loading = true;
  error: string | null = null;
  share?: ResolveShareResponseDto;

  constructor(private route: ActivatedRoute, private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get("token");
    if (!token) {
      this.error = this.i18n.t("shareViewer.error.invalid");
      this.loading = false;
      return;
    }

    this.api.resolvePublicShare(token).subscribe({
      next: (share) => {
        this.share = share as ResolveShareResponseDto;
        this.loading = false;
      },
      error: (err) => {
        this.error =
          err.status === 404 ? this.i18n.t("shareViewer.error.notFound") : this.i18n.t("shareViewer.error.expired");
        this.loading = false;
      }
    });
  }
}
