import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/api/api.service";
import { CalendarEventDto } from "personal-cloud-shared";
import { formatDateTime } from "../../core/utils/date.util";

@Component({
  selector: "app-calendar",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./calendar.component.html",
  styleUrls: ["./calendar.component.css"]
})
export class CalendarComponent implements OnInit {
  events: CalendarEventDto[] = [];
  unavailable = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listEvents().subscribe({
      next: (events) => (this.events = events),
      error: () => (this.unavailable = true)
    });
  }

  add() {
    const title = prompt("Titre de l'événement ?");
    const startsAt = prompt("Date (YYYY-MM-DD)") || "";
    if (!title || !startsAt) return;
    this.api.createEvent({ id: "", title, startsAt, endsAt: startsAt }).subscribe({
      next: () => this.load(),
      error: (err) => alert(err.message || "Création impossible")
    });
  }

  remove(event: CalendarEventDto) {
    if (!confirm("Supprimer l'événement ?")) return;
    this.api.deleteEvent(event.id).subscribe({
      next: () => (this.events = this.events.filter((e) => e.id !== event.id)),
      error: (err) => alert(err.message || "Suppression impossible")
    });
  }

  format(date?: string | Date | null) {
    return date ? formatDateTime(date) : "";
  }
}
