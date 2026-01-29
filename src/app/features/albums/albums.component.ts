import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/api/api.service";
import { AlbumDto } from "personal-cloud-shared";
import { DialogService } from "../../core/ui/dialog.service";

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

  constructor(private api: ApiService, private dialog: DialogService) {}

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
      title: "Nouvel album",
      message: "Titre de l'album ?",
      placeholder: "Titre"
    });
    if (!title) return;
    this.api.createAlbum({ title, itemIds: [] }).subscribe({
      next: () => this.load(),
      error: (err) => this.dialog.confirm({ title: "Erreur", message: err.message || "Création impossible" })
    });
  }

  async edit(album: AlbumDto) {
    const title = await this.dialog.prompt({
      title: "Renommer",
      message: "Nouveau titre",
      defaultValue: album.title
    });
    if (!title) return;
    this.api.updateAlbum(album.id, { title }).subscribe({
      next: () => this.load(),
      error: (err) => this.dialog.confirm({ title: "Erreur", message: err.message || "Mise à jour impossible" })
    });
  }

  async remove(album: AlbumDto) {
    const ok = await this.dialog.confirm({ title: "Supprimer", message: "Supprimer l'album ?" });
    if (!ok) return;
    this.api.deleteAlbum(album.id).subscribe({
      next: () => this.load(),
      error: (err) => this.dialog.confirm({ title: "Erreur", message: err.message || "Suppression impossible" })
    });
  }
}
