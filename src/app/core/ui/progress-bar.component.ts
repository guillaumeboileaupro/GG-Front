import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";

@Component({
  selector: "ui-progress",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="track">
      <div class="bar" [style.width.%]="value"></div>
    </div>
  `,
  styles: [
    `
      .track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: #111b2e;
        overflow: hidden;
      }
      .bar {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(135deg, #3b82f6, #22d3ee);
        transition: width 0.2s ease;
      }
    `
  ]
})
export class ProgressBarComponent {
  @Input() value = 0;
}
