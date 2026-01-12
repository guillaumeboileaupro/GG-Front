import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { PhotoDto } from "personal-cloud-shared";
import { formatDateTime } from "../../core/utils/date.util";

@Component({
  selector: "app-photos",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./photos.component.html",
  styleUrls: ["./photos.component.css"]
})
export class PhotosComponent implements OnInit {
  photos: PhotoDto[] = [];
  unavailable = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.getTimeline({ page: 1, pageSize: 20 }).subscribe({
      next: (resp) => (this.photos = resp.items || []),
      error: () => (this.unavailable = true)
    });
  }

  format(date?: string | Date | null) {
    return date ? formatDateTime(date) : "";
  }
}
