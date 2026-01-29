import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { ShareDto } from "personal-cloud-shared";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { DialogService } from "../../core/ui/dialog.service";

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

  constructor(private api: ApiService, private dialog: DialogService) {}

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
    const resourceId = await this.dialog.prompt({
      title: "Partager",
      message: "ID de la ressource a partager ?",
      placeholder: "ID"
    });
    const resourceType = await this.dialog.prompt({
      title: "Type",
      message: "Type (file|photo)",
      placeholder: "file"
    });
    if (!resourceId || !resourceType) return;
    this.api.createShare({ resourceId, resourceType }).subscribe({
      next: (share) => {
        this.message = "Lien créé";
        this.shares = [share, ...this.shares];
        const url = `${this.origin}/s/${share.token}`;
        copyToClipboard(url);
      },
      error: (err) => this.dialog.confirm({ title: "Erreur", message: err.message || "Création impossible" })
    });
  }

  async revoke(share: ShareDto) {
    const ok = await this.dialog.confirm({ title: "Revoquer", message: "Revoquer ce lien ?" });
    if (!ok) return;
    this.api.revokeShare(share.id).subscribe({
      next: () => (this.shares = this.shares.filter((s) => s.id !== share.id)),
      error: (err) => this.dialog.confirm({ title: "Erreur", message: err.message || "Révocation impossible" })
    });
  }

  copyUrl(share: ShareDto) {
    const url = `${this.origin}/s/${share.token}`;
    copyToClipboard(url);
    this.message = "URL copiée";
  }
}
