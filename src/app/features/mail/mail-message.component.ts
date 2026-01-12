import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";
import { MailMessageDto } from "personal-cloud-shared";

@Component({
  selector: "mail-message",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./mail-message.component.html",
  styleUrls: ["./mail-message.component.css"]
})
export class MailMessageComponent {
  @Input() message?: MailMessageDto;
}
