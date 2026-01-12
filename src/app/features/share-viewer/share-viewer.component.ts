import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { ResolveShareResponseDto } from "personal-cloud-shared";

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

  constructor(private route: ActivatedRoute, private api: ApiService) {}

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get("token");
    if (!token) {
      this.error = "Lien invalide";
      this.loading = false;
      return;
    }

    this.api.resolvePublicShare(token).subscribe({
      next: (share) => {
        this.share = share as ResolveShareResponseDto;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.status === 404 ? "Contenu introuvable" : "Lien expiré ou invalide";
        this.loading = false;
      }
    });
  }
}
