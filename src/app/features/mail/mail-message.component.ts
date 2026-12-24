import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";
import { GmailMessageDto } from "gg-shared";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "mail-message",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./mail-message.component.html",
  styleUrls: ["./mail-message.component.css"]
})
export class MailMessageComponent {
  @Input() message?: GmailMessageDto;

  constructor(public i18n: I18nService) {}
}
