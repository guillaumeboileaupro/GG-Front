import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { MailMessageDto } from "personal-cloud-shared";
import { MailMessageComponent } from "./mail-message.component";

@Component({
  selector: "app-mail",
  standalone: true,
  imports: [CommonModule, MailMessageComponent],
  templateUrl: "./mail.component.html",
  styleUrls: ["./mail.component.css"]
})
export class MailComponent implements OnInit {
  messages: MailMessageDto[] = [];
  selected?: MailMessageDto;
  unavailable = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listMessages({ page: 1, pageSize: 20 }).subscribe({
      next: (resp) => (this.messages = resp.items || []),
      error: () => (this.unavailable = true)
    });
  }

  open(msg: MailMessageDto) {
    this.api.getMessage(msg.id).subscribe({
      next: (full) => (this.selected = full),
      error: () => (this.unavailable = true)
    });
  }
}
