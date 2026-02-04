import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/api/api.service";
import { AlbumDto } from "personal-cloud-shared";
import { DialogService } from "../../core/ui/dialog.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-albums",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./albums.component.html",
  styleUrls: ["./albums.component.css"]
})
export class AlbumsComponent implements OnInit {
  albums: AlbumDto[] = [];
  unavailable = false;

  constructor(private api: ApiService, private dialog: DialogService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listAlbums().subscribe({
      next: (albums) => (this.albums = albums),
      error: () => (this.unavailable = true)
    });
  }

  async create() {
    const title = await this.dialog.prompt({
      title: this.i18n.t("albums.dialog.create.title"),
      message: this.i18n.t("albums.dialog.create.message"),
      placeholder: this.i18n.t("albums.dialog.create.placeholder")
    });
    if (!title) return;
    this.api.createAlbum({ title, itemIds: [] }).subscribe({
      next: () => this.load(),
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("albums.error.createFailed")
        })
    });
  }

  async edit(album: AlbumDto) {
    const title = await this.dialog.prompt({
      title: this.i18n.t("common.rename"),
      message: this.i18n.t("albums.dialog.edit.message"),
      defaultValue: album.title
    });
    if (!title) return;
    this.api.updateAlbum(album.id, { title }).subscribe({
      next: () => this.load(),
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("albums.error.updateFailed")
        })
    });
  }

  async remove(album: AlbumDto) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("albums.dialog.delete.message")
    });
    if (!ok) return;
    this.api.deleteAlbum(album.id).subscribe({
      next: () => this.load(),
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("albums.error.deleteFailed")
        })
    });
  }
}
