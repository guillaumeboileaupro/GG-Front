import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Output } from "@angular/core";

@Component({
  selector: "upload-dropzone",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="dropzone"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
      [class.hover]="hover"
    >
      <p>Glissez-déposez vos fichiers ici ou cliquez</p>
      <input type="file" multiple (change)="onSelect($event)" />
    </div>
  `,
  styles: [
    `
      .dropzone {
        border: 1px dashed var(--border);
        border-radius: 12px;
        padding: 16px;
        text-align: center;
        position: relative;
        color: var(--muted);
        background: var(--surface-2);
      }
      .dropzone.hover {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }
    `
  ]
})
export class UploadDropzoneComponent {
  hover = false;
  @Output() filesSelected = new EventEmitter<FileList | File[]>();

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.hover = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.hover = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.hover = false;
    if (event.dataTransfer?.files) {
      this.filesSelected.emit(event.dataTransfer.files);
    }
  }

  onSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.filesSelected.emit(input.files);
    }
  }
}
