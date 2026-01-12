import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { ShareDto } from "personal-cloud-shared";
import { copyToClipboard } from "../../core/utils/clipboard.util";

@Component({
  selector: "app-shares",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./shares.component.html",
  styleUrls: ["./shares.component.css"]
})
export class SharesComponent implements OnInit {
  shares: ShareDto[] = [];
  unavailable = false;
  message = "";
  origin = typeof window !== "undefined" ? window.location.origin : "";

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listShares().subscribe({
      next: (shares) => (this.shares = shares),
      error: () => (this.unavailable = true)
    });
  }

  async create() {
    const resourceId = prompt("ID de la ressource à partager ?");
    const resourceType = prompt("Type (file|album|cv) ?");
    if (!resourceId || !resourceType) return;
    this.api.createShare({ resourceId, resourceType }).subscribe({
      next: (share) => {
        this.message = "Lien créé";
        this.shares = [share, ...this.shares];
        const url = `${this.origin}/s/${share.token}`;
        copyToClipboard(url);
      },
      error: (err) => alert(err.message || "Création impossible")
    });
  }

  revoke(share: ShareDto) {
    if (!confirm("Révoquer ce lien ?")) return;
    this.api.revokeShare(share.id).subscribe({
      next: () => (this.shares = this.shares.filter((s) => s.id !== share.id)),
      error: (err) => alert(err.message || "Révocation impossible")
    });
  }

  copyUrl(share: ShareDto) {
    const url = `${this.origin}/s/${share.token}`;
    copyToClipboard(url);
    this.message = "URL copiée";
  }
}
