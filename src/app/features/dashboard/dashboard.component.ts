import { CommonModule } from "@angular/common";
import { Component, OnInit, computed } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { AuthService } from "../../core/auth/auth.service";
import { DriveFileDto, AlbumDto, CalendarEventDto } from "personal-cloud-shared";

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./dashboard.component.html",
  styleUrls: ["./dashboard.component.css"]
})
export class DashboardComponent implements OnInit {
  user = computed(() => this.auth.user());
  recentFiles: DriveFileDto[] = [];
  recentAlbums: AlbumDto[] = [];
  upcomingEvents: CalendarEventDto[] = [];

  filesUnavailable = false;
  albumsUnavailable = false;
  eventsUnavailable = false;

  constructor(private api: ApiService, private auth: AuthService) {}

  ngOnInit() {
    this.loadFiles();
    this.loadAlbums();
    this.loadEvents();
  }

  private loadFiles() {
    this.api.listFiles({ page: 1, pageSize: 5 }).subscribe({
      next: (resp) => (this.recentFiles = resp.items || []),
      error: () => (this.filesUnavailable = true)
    });
  }

  private loadAlbums() {
    this.api.listAlbums().subscribe({
      next: (albums) => (this.recentAlbums = albums.slice(0, 5)),
      error: () => (this.albumsUnavailable = true)
    });
  }

  private loadEvents() {
    this.api.listEvents().subscribe({
      next: (events) => (this.upcomingEvents = events.slice(0, 5)),
      error: () => (this.eventsUnavailable = true)
    });
  }
}
