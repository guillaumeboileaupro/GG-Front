import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/api/api.service";
import { AlbumDto } from "personal-cloud-shared";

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

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listAlbums().subscribe({
      next: (albums) => (this.albums = albums),
      error: () => (this.unavailable = true)
    });
  }

  create() {
    const title = prompt("Titre de l'album ?");
    if (!title) return;
    this.api.createAlbum({ title, itemIds: [] }).subscribe({
      next: () => this.load(),
      error: (err) => alert(err.message || "Création impossible")
    });
  }

  edit(album: AlbumDto) {
    const title = prompt("Nouveau titre", album.title);
    if (!title) return;
    this.api.updateAlbum(album.id, { title }).subscribe({
      next: () => this.load(),
      error: (err) => alert(err.message || "Mise à jour impossible")
    });
  }

  remove(album: AlbumDto) {
    if (!confirm("Supprimer l'album ?")) return;
    this.api.deleteAlbum(album.id).subscribe({
      next: () => this.load(),
      error: (err) => alert(err.message || "Suppression impossible")
    });
  }
}
