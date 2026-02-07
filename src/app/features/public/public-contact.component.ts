import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ApiService, PublicContactInfoDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-public-contact",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./public-contact.component.html",
  styleUrls: ["./public-contact.component.css"]
})
export class PublicContactComponent implements OnInit {
  infoLoading = false;
  infoError = "";
  submitting = false;
  submitted = false;
  success = "";
  error = "";

  info: PublicContactInfoDto = {
    email: ""
  };

  form = {
    name: "",
    email: "",
    subject: "",
    message: ""
  };

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.loadInfo();
  }

  get isNameInvalid() {
    return this.submitted && this.form.name.trim().length < 2;
  }

  get isEmailInvalid() {
    if (!this.submitted) return false;
    const value = this.form.email.trim();
    return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  get isSubjectInvalid() {
    return this.submitted && this.form.subject.trim().length < 3;
  }

  get isMessageInvalid() {
    return this.submitted && this.form.message.trim().length < 10;
  }

  submit() {
    if (this.submitting) return;
    this.submitted = true;
    this.success = "";
    this.error = "";

    if (this.isNameInvalid || this.isEmailInvalid || this.isSubjectInvalid || this.isMessageInvalid) {
      return;
    }

    this.submitting = true;
    this.api
      .submitPublicContact({
        name: this.form.name.trim(),
        email: this.form.email.trim(),
        subject: this.form.subject.trim(),
        message: this.form.message.trim()
      })
      .subscribe({
        next: () => {
          this.submitting = false;
          this.success = this.i18n.t("publicContact.status.success");
          this.submitted = false;
          this.form = { name: "", email: "", subject: "", message: "" };
        },
        error: (err: Error) => {
          this.submitting = false;
          this.error = err.message || this.i18n.t("publicContact.status.error");
        }
      });
  }

  private loadInfo() {
    this.infoLoading = true;
    this.infoError = "";
    this.api.getPublicContactInfo().subscribe({
      next: (payload) => {
        this.info = payload || { email: "" };
        this.infoLoading = false;
      },
      error: () => {
        this.infoLoading = false;
        this.infoError = this.i18n.t("publicContact.status.infoError");
      }
    });
  }
}
