import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { I18nService, Locale } from "../../../core/utils/i18n.service";
import { I18nPipe } from "../../../core/utils/i18n.pipe";

@Component({
  selector: "app-settings-language",
  standalone: true,
  imports: [CommonModule, I18nPipe],
  template: `
    <section class="settings-panel">
      <header class="panel-header">
        <h3>{{ "settings.language.title" | t }}</h3>
      </header>
      <div class="panel-body">
        <label class="radio">
          <input type="radio" name="lang" [checked]="locale === 'fr'" (change)="set('fr')" />
          {{ "settings.language.fr" | t }}
        </label>
        <label class="radio">
          <input type="radio" name="lang" [checked]="locale === 'en'" (change)="set('en')" />
          {{ "settings.language.en" | t }}
        </label>
      </div>
    </section>
  `,
  styles: [
    `
      .settings-panel {
        background: var(--settings-panel);
        border: 1px solid var(--settings-border);
        border-radius: 14px;
        padding: 16px;
      }
      .panel-header h3 {
        margin: 0 0 12px;
        font-size: 16px;
      }
      .panel-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .radio {
        display: flex;
        align-items: center;
        gap: 8px;
      }
    `
  ]
})
export class LanguageSectionComponent {
  locale: Locale = this.i18n.getLocale();

  constructor(private i18n: I18nService) {}

  set(value: Locale) {
    this.locale = value;
    this.i18n.setLocale(value);
  }
}
