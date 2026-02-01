import { ChangeDetectorRef, Pipe, PipeTransform } from "@angular/core";
import { I18nService } from "./i18n.service";

@Pipe({ name: "t", standalone: true, pure: false })
export class I18nPipe implements PipeTransform {
  constructor(private i18n: I18nService, private cdr: ChangeDetectorRef) {}

  transform(key: string, params?: Record<string, string | number>, fallback?: string): string {
    this.cdr.markForCheck();
    return this.i18n.t(key, params, fallback);
  }
}
