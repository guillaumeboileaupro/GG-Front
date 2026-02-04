import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { NoteDto } from "personal-cloud-shared";
import { NotesApiService } from "./notes-api.service";
import { EmptyStateComponent } from "../../core/ui/empty-state.component";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-public-note",
  standalone: true,
  imports: [CommonModule, RouterLink, EmptyStateComponent],
  templateUrl: "./public-note.component.html",
  styleUrls: ["./public-note.component.css"]
})
export class PublicNoteComponent implements OnInit {
  note: NoteDto | null = null;
  loading = true;
  error = "";

  constructor(private route: ActivatedRoute, private api: NotesApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get("token");
    if (!token) {
      this.error = this.i18n.t("notes.public.error.invalidLink");
      this.loading = false;
      return;
    }
    this.api.getPublicNote(token).subscribe({
      next: (note) => {
        this.note = note;
        this.loading = false;
      },
      error: () => {
        this.error = this.i18n.t("notes.public.error.unavailable");
        this.loading = false;
      }
    });
  }
}
